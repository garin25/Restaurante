package com.example.restaurante.config;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.Http403ForbiddenEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private static final Logger logger = LoggerFactory.getLogger(SecurityConfig.class);
    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();
    private final JwtAuthenticationFilter jwtAuthFilter;

    // Ya no pedimos el UsuarioRepository aquí
    public SecurityConfig(JwtAuthenticationFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(authRequest -> authRequest
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers(endpointPost("/api/rest/pedidos/*/pagar")).permitAll()
                        .requestMatchers(endpointPost("/api/public/restaurantes/*/mesas/*/pagar")).permitAll()
                        .requestMatchers("/api/public/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/rest/public/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/rest/push/public-key").permitAll()
                        .requestMatchers("/api/rest/admin/mercadopago/**").hasAuthority("ROLE_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/rest/mercadopago/callback").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/rest/mercadopago/webhook").permitAll()
                        .requestMatchers("/api/rest/push/**").authenticated()
                        // ¡EL ENDPOINT DEL WEBSOCKET! (Abierto para el Handshake inicial)
                        .requestMatchers("/ws-restaurante/**").permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(exceptionHandling -> exceptionHandling
                        .authenticationEntryPoint((request, response, exception) -> {
                            logger.warn(
                                    "401/403 EntryPoint en {} {} causa={}",
                                    request.getMethod(),
                                    request.getRequestURI(),
                                    exception.getMessage(),
                                    exception
                            );
                            new Http403ForbiddenEntryPoint().commence(request, response, exception);
                        })
                        .accessDeniedHandler((request, response, exception) -> {
                            Authentication authentication =
                                    SecurityContextHolder.getContext().getAuthentication();
                            logger.warn(
                                    "HTTP 403 en filtro Spring Security {} {} origin={} authenticated={} "
                                            + "authorities={} exception={} message={}",
                                    request.getMethod(),
                                    request.getRequestURI(),
                                    request.getHeader("Origin"),
                                    authentication != null && authentication.isAuthenticated(),
                                    authentication == null ? "[]" : authentication.getAuthorities(),
                                    exception.getClass().getName(),
                                    exception.getMessage(),
                                    exception
                            );
                            response.sendError(HttpServletResponse.SC_FORBIDDEN);
                        })
                )
                .sessionManagement(sessionManager ->
                        sessionManager.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private static RequestMatcher endpointPost(String pathPattern) {
        return request -> {
            if (!HttpMethod.POST.matches(request.getMethod())) {
                return false;
            }
            String contextPath = request.getContextPath();
            String requestPath = request.getRequestURI();
            if (!contextPath.isEmpty() && requestPath.startsWith(contextPath)) {
                requestPath = requestPath.substring(contextPath.length());
            }
            return PATH_MATCHER.match(pathPattern, requestPath);
        };
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(List.of("http://localhost:5173", "*"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}