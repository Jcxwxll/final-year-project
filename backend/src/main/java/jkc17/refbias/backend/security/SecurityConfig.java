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

@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    AuthenticationManager authenticationManager(CustomUserDetailsService uds, PasswordEncoder pe) {
        var provider = new DaoAuthenticationProvider(uds);
        provider.setPasswordEncoder(pe);
        return new ProviderManager(provider);
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        var config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5173", "http://localhost:3000"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository contextRepo
    ) throws Exception {
        return http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf.disable())
                .securityContext(ctx -> ctx.securityContextRepository(contextRepo))
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                )
                .authorizeHttpRequests(auth -> auth
                        // Auth endpoints are public
                        .requestMatchers("/api/auth/**").permitAll()

                        // Public read-only endpoints (referee stats, fixture data)
                        .requestMatchers(HttpMethod.GET, "/api/referee-analysis/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/fixtures/**").permitAll()

                        // Admin-only: referee merge
                        .requestMatchers(HttpMethod.POST, "/api/referee-analysis/merge-referees").hasRole("ADMIN")

                        // Admin-only: sync/enrich operations
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/sync-range").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/fixtures/sync-runs").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/enrich").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/enrich").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/events/sync").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/fixtures/*/stats/sync").hasRole("ADMIN")

                        // Health/actuator
                        .requestMatchers("/actuator/**").permitAll()

                        // Everything else requires authentication
                        .anyRequest().authenticated()
                )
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