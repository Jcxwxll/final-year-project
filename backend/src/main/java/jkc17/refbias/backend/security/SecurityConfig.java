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
 * Authorisation model:
 *   - PUBLIC: Auth endpoints, all GET requests on referee analysis and fixtures
 *     (anyone can browse the referee league table).
 *   - ADMIN only: All POST/mutation endpoints
 *     These are data management operations that should only be triggered by admins.
 *   - AUTHENTICATED: Future features like voting/commenting.
 *
 */
@Configuration
public class SecurityConfig {

    /** BCrypt password encoder*/
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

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
                .csrf(csrf -> csrf.disable()) // API only backend, no form submissions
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

                        // --- INCIDENT endpoints ---
                        .requestMatchers(HttpMethod.GET, "/api/incidents/**").permitAll()            // Browse incidents/comments
                        .requestMatchers(HttpMethod.DELETE, "/api/incidents/**").hasRole("ADMIN")    // Moderation
                        // POST /api/incidents/*, POST /api/incidents/*/vote, POST /api/incidents/*/comments
                        // fall through to .anyRequest().authenticated() below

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