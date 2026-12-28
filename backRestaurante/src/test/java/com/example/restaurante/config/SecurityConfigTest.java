package com.example.restaurante.config;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class SecurityConfigTest {

    @Test
    void corsPermitePostDesdeElFrontendDeProduccion() {
        SecurityConfig config = new SecurityConfig(mock(JwtAuthenticationFilter.class));
        CorsConfigurationSource source = config.corsConfigurationSource();
        MockHttpServletRequest request = new MockHttpServletRequest();
        String origen = "https://restaurante-nine-fawn.vercel.app";

        CorsConfiguration cors = source.getCorsConfiguration(request);

        assertNotNull(cors);
        assertEquals(origen, cors.checkOrigin(origen));
        assertTrue(cors.getAllowedMethods().contains(HttpMethod.POST.name()));
    }
}
