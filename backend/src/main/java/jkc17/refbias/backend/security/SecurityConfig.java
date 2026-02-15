package jkc17.refbias.backend.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Spring Security configuration
 *
 * Authentication strategy: SESSION-BASED authentication (not JWT).
 *   - User logs in via /api/auth/login -> Spring creates an HTTP session.
 *   - Session cookie (JSESSIONID) is sent with subsequent requests.
 *   - This is simpler than JWT for a server-rendered/SPA app and avoids
 *     token refresh complexity.
 *
 * Authorisation model:
 *   - PUBLIC: Auth endpoints, all GET requests on referee-analysis and fixtures
 *     (anyone can browse the referee league table).
 *   - ADMIN only: All POST/mutation endpoints (sync, enrich, merge referees).
 *     These are data management operations that should only be triggered by admins.
 *   - AUTHENTICATED: Everything else (future features like voting/commenting).
 *
 * Password hashing: BCrypt.
 *
 * CSRF: Disabled because the React frontend communicates via JSON API calls,
 * not form submissions. CORS is configured to only allow the React dev server origins.
 */
@Configuration
public class SecurityConfig {

    /** BCrypt password encoder - used for hashing passwords on registration and verifying on login. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Session-backed security context repository.
     * Stores the SecurityContext in the session,
     * so it persists across requests within the same session.
     */
    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    /**
     * Authentication manager using DAO-based authentication.
     * CustomUserDetailsService loads user from the database,
     * DaoAuthenticationProvider compares the BCrypt-hashed password.
     */
    @Bean
    AuthenticationManager authenticationManager(CustomUserDetailsService uds, PasswordEncoder pe) {
        var provider = new DaoAuthenticationProvider(uds);
        provider.setPasswordEncoder(pe);
        return new ProviderManager(provider);
    }

    /**
     * CORS configuration - allows the React dev server (Vite on port 5173) to
     * make cross-origin requests to the Spring Boot backend (port 8080).
     * AllowCredentials=true is required for session cookies to be sent cross-origin.
     */
    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        var config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5173", "http://localhost:3000"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true); // Required for session cookies
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    /**
     * Main security filter chain - defines the authorisation rules for all endpoints.
     */
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository contextRepo
    ) throws Exception {
        return http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable()) // Disabled: API-only backend, no form submissions
                .securityContext(ctx -> ctx.securityContextRepository(contextRepo))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED) // Create session on login
                )
                .authorizeHttpRequests(auth -> auth
                        // --- PUBLIC endpoints ---
                        .requestMatchers("/api/auth/**").permitAll()                               // Login/register
                        .requestMatchers(HttpMethod.GET, "/api/referee-analysis/**").permitAll()   // Browse referee data
                        .requestMatchers(HttpMethod.GET, "/api/fixtures/**").permitAll()           // Browse fixture data

                        // --- ADMIN-ONLY endpoints (data management) ---
                        .requestMatchers(HttpMethod.POST, "/api/referee-analysis/merge-referees").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/sync-range").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/fixtures/sync-runs").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/enrich").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/enrich").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/events/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/stats/sync").hasRole("ADMIN")

                        // --- Infrastructure ---
                        .requestMatchers("/actuator/**").permitAll()

                        // --- Everything else requires authentication ---
                        .anyRequest().authenticated()
                )
                // Return JSON error responses instead of redirecting to a login page
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((req, res, authEx) -> {
                            res.setStatus(HttpStatus.UNAUTHORIZED.value());
                            res.setContentType("application/json");
                            res.getWriter().write("{\"error\":\"Not authenticated\"}");
                        })
                        .accessDeniedHandler((req, res, denied) -> {
                            res.setStatus(HttpStatus.FORBIDDEN.value());
                            res.setContentType("application/json");
                            res.getWriter().write("{\"error\":\"Access denied\"}");
                        })
                )
                .build();
    }
}