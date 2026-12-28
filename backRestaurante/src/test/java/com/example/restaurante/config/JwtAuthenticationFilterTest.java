package com.example.restaurante.config;

import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.entidades.enums.RolNombre;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.Set;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtService jwtService;
    @Mock
    private UserDetailsService userDetailsService;

    private JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        filter = new JwtAuthenticationFilter(jwtService, userDetailsService);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void autenticaElUsuarioConLaAuthorityAdminCargadaDesdeLaBase() throws Exception {
        Usuario admin = new Usuario();
        admin.setUsername("admin4");
        admin.setRoles(Set.of(RolNombre.ROLE_ADMIN));
        when(jwtService.getUsernameFromToken("token-admin4")).thenReturn("admin4");
        when(userDetailsService.loadUserByUsername("admin4")).thenReturn(admin);
        when(jwtService.isTokenValid("token-admin4", admin)).thenReturn(true);

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer token-admin4");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean filterChainContinued = new AtomicBoolean();

        filter.doFilter(request, response, (req, res) -> {
            var authentication = SecurityContextHolder.getContext().getAuthentication();
            assertNotNull(authentication);
            assertTrue(authentication.getAuthorities().contains(new SimpleGrantedAuthority("ROLE_ADMIN")));
            filterChainContinued.set(true);
        });

        assertTrue(filterChainContinued.get());
        assertEquals(HttpServletResponse.SC_OK, response.getStatus());
        verify(userDetailsService).loadUserByUsername("admin4");
    }

    @Test
    void rechazaUnJwtQueNoSePuedeParsearEnLugarDeContinuarComoAnonimo() throws Exception {
        when(jwtService.getUsernameFromToken("token-invalido"))
                .thenThrow(new IllegalArgumentException("JWT inválido"));

        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer token-invalido");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean filterChainContinued = new AtomicBoolean();

        filter.doFilter(request, response, (req, res) -> filterChainContinued.set(true));

        assertFalse(filterChainContinued.get());
        assertEquals(HttpServletResponse.SC_UNAUTHORIZED, response.getStatus());
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verifyNoInteractions(userDetailsService);
    }

    @Test
    void noDejaQueUnJwtExpiradoBloqueeLosEndpointsPublicosDePago() throws Exception {
        for (String path : List.of(
                "/api/rest/pedidos/18/pagar",
                "/api/public/restaurantes/4/mesas/2/pagar"
        )) {
            MockHttpServletRequest request = new MockHttpServletRequest();
            request.setMethod("POST");
            request.setServletPath(path);
            request.addHeader("Authorization", "Bearer token-invalido");
            MockHttpServletResponse response = new MockHttpServletResponse();
            AtomicBoolean filterChainContinued = new AtomicBoolean();

            filter.doFilter(request, response, (req, res) -> filterChainContinued.set(true));

            assertTrue(filterChainContinued.get(), path);
            assertEquals(HttpServletResponse.SC_OK, response.getStatus(), path);
        }
        verifyNoInteractions(jwtService, userDetailsService);
    }
}
