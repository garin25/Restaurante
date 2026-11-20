package com.example.restaurante.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;

    public JwtAuthenticationFilter(JwtService jwtService, UserDetailsService userDetailsService) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // 1. Buscamos el token en la cabecera "Authorization"
        final String token = getTokenFromRequest(request);
        String username = null;

        // Si no hay token, lo dejamos pasar
        if (token == null) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            // 2. Extraemos el usuario del token (AQUÍ puede explotar si el token está vencido)
            username = jwtService.getUsernameFromToken(token);
        } catch (Exception e) {
            // Si el token está vencido o es inválido, mostramos el error en consola
            // pero dejamos que siga sin autenticar (Spring Security lo bloqueará con un 403 si la ruta lo requiere,
            // pero no romperá el login público).
            System.out.println("Error procesando el token: " + e.getMessage());
        }

        // 3. Si hay usuario y aún no está autenticado
        if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {

            UserDetails userDetails = userDetailsService.loadUserByUsername(username);

            // 4. Si el token es válido, lo registramos
            if (jwtService.isTokenValid(token, userDetails)) {
                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        userDetails,
                        null,
                        userDetails.getAuthorities()
                );

                authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                // Guardamos la sesión
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }

        // Le dice a Spring: "Ya terminé de revisar el token, deja que la petición siga hacia el Controlador"
        filterChain.doFilter(request, response);
    }

    // Método auxiliar para limpiar la palabra "Bearer " del token
    private String getTokenFromRequest(HttpServletRequest request) {
        final String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (StringUtils.hasText(authHeader) && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7); // Cortamos los primeros 7 caracteres ("Bearer ")
        }
        return null;
    }
}