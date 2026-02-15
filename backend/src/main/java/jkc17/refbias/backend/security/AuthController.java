package jkc17.refbias.backend.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * REST controller for user authentication (register, login, logout, session check).
 *
 * Uses SESSION-BASED auth (not JWT):
 *   - Login creates an HTTP session, Spring stores the SecurityContext in it.
 *   - The browser receives a JSESSIONID cookie and sends it with every subsequent request.
 *   - Logout invalidates the session server-side.
 *
 * Endpoints:
 *   POST /api/auth/register  → Create new user account (BCrypt-hashed password)
 *   POST /api/auth/login     → Authenticate and create session
 *   POST /api/auth/logout    → Destroy session
 *   GET  /api/auth/me        → Check current session (used on app load for session restore)
 *
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;        // BCrypt
    private final AuthenticationManager authManager;      // DAO-based auth
    private final SecurityContextRepository securityContextRepo; // Session-backed context storage

    public AuthController(
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authManager,
            SecurityContextRepository securityContextRepo
    ) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.authManager = authManager;
        this.securityContextRepo = securityContextRepo;
    }

    // --- Request/Response DTOs (Java records for immutable, concise data carriers) ---

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 32) String username,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 128) String password
    ) {}

    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record UserResponse(Long id, String username, String email, String role) {}

    /**
     * Register a new user account.
     *
     * Steps:
     *  1. Check for duplicate username/email (return 409 Conflict if taken).
     *  2. Hash the password with BCrypt.
     *  3. Save the user with default role "USER".
     *  4. Return the created user details (201 Created).
     */
    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest req) {
        // Uniqueness checks
        if (userRepo.existsByUsername(req.username())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Username already taken"));
        }
        if (userRepo.existsByEmail(req.email())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("error", "Email already registered"));
        }

        // Create and persist the new user with BCrypt-hashed password
        UserEntity user = new UserEntity();
        user.setUsername(req.username());
        user.setEmail(req.email());
        user.setPassword(passwordEncoder.encode(req.password())); // BCrypt hash
        user.setRole("USER"); // Default role - ADMIN is assigned manually in the database
        userRepo.save(user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getRole()));
    }

    /**
     * Authenticate a user and create an HTTP session.
     *
     * Steps:
     *  1. Attempt authentication via the AuthenticationManager.
     *  2. On success: create a SecurityContext, save it to the session, return user details.
     *  3. On failure: return 401 Unauthorized.
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest httpReq,
            HttpServletResponse httpRes
    ) {
        try {
            // Authenticate against the database (CustomUserDetailsService + BCrypt)
            Authentication auth = authManager.authenticate(
                    new UsernamePasswordAuthenticationToken(req.username(), req.password())
            );

            // Create and persist the security context in the HTTP session
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(auth);
            SecurityContextHolder.setContext(context);
            securityContextRepo.saveContext(context, httpReq, httpRes); // Writes to JSESSIONID

            UserEntity user = userRepo.findByUsername(req.username()).orElseThrow();
            return ResponseEntity.ok(new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getRole()));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Invalid username or password"));
        }
    }

    /** Logout: invalidate the HTTP session and clear the security context. */
    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest req) {
        req.getSession().invalidate();
        SecurityContextHolder.clearContext();
        return ResponseEntity.ok(Map.of("message", "Logged out"));
    }

    /**
     * Session check endpoint - called by the frontend on page load to restore auth state.
     * If the browser has a valid JSESSIONID cookie, this returns the current user details.
     * If not authenticated (no session or expired), returns 401.
     */
    @GetMapping("/me")
    public ResponseEntity<?> me() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Not authenticated"));
        }

        String username = auth.getName();
        UserEntity user = userRepo.findByUsername(username).orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "User not found"));
        }

        return ResponseEntity.ok(new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getRole()));
    }
}