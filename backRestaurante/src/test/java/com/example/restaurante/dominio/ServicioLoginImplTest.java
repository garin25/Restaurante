package com.example.restaurante.dominio;

import com.example.restaurante.config.JwtService;
import com.example.restaurante.dto.AuthResponse;
import com.example.restaurante.dto.RegistroRequest;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.example.restaurante.infraestructura.RepositorioUsuario;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServicioLoginImplTest {

    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private RepositorioUsuario usuarioRepository;
    @Mock
    private RepositorioRestaurante repositorioRestaurante;
    @Mock
    private JwtService jwtService;
    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private ServicioLoginImpl servicioLogin;

    @Test
    void registrar_crearRestaurante_creaLocalYUsuarioAdminEnTransaccion() {
        RegistroRequest req = new RegistroRequest(
                "admin1", "secret123", "CREAR_RESTAURANTE", "Pizzería Don José", null, null
        );

        when(usuarioRepository.findByUsername("admin1")).thenReturn(Optional.empty());
        when(repositorioRestaurante.findBySlug("pizzeria-don-jose")).thenReturn(Optional.empty());
        when(repositorioRestaurante.findByCodigoInvitacionIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(repositorioRestaurante.save(any(Restaurante.class))).thenAnswer(i -> {
            Restaurante r = i.getArgument(0);
            r.setId(10L);
            return r;
        });
        when(passwordEncoder.encode("secret123")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(i -> i.getArgument(0));
        when(jwtService.getToken(any(Usuario.class))).thenReturn("jwt-token-admin");

        AuthResponse res = servicioLogin.registrar(req);

        assertEquals("jwt-token-admin", res.token());
        assertEquals("admin1", res.username());
        assertEquals("ROLE_ADMIN", res.rolPrincipal());

        ArgumentCaptor<Restaurante> restCaptor = ArgumentCaptor.forClass(Restaurante.class);
        verify(repositorioRestaurante).save(restCaptor.capture());
        assertEquals("Pizzería Don José", restCaptor.getValue().getNombre());
        assertEquals("pizzeria-don-jose", restCaptor.getValue().getSlug());
        assertTrue(restCaptor.getValue().getCodigoInvitacion().matches("^PIZZ-[A-Z0-9]{4}$"));

        ArgumentCaptor<Usuario> userCaptor = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarioRepository).save(userCaptor.capture());
        assertTrue(userCaptor.getValue().getRoles().contains(RolNombre.ROLE_ADMIN));
        assertEquals(10L, userCaptor.getValue().getRestaurante().getId());
    }

    @Test
    void registrar_unirseEquipo_buscaCaseInsensitiveYAsignaCamarero() {
        Restaurante rest = new Restaurante();
        rest.setId(5L);
        rest.setNombre("Pizzería");
        rest.setCodigoInvitacion("PIZZ-A8F2");

        RegistroRequest req = new RegistroRequest(
                "mozo1", "secret123", "UNIRSE_EQUIPO", null, "pizz-a8f2", "ROLE_CAMARERO"
        );

        when(usuarioRepository.findByUsername("mozo1")).thenReturn(Optional.empty());
        when(repositorioRestaurante.findByCodigoInvitacionIgnoreCase("pizz-a8f2")).thenReturn(Optional.of(rest));
        when(passwordEncoder.encode("secret123")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(i -> i.getArgument(0));
        when(jwtService.getToken(any(Usuario.class))).thenReturn("jwt-token-mozo");

        AuthResponse res = servicioLogin.registrar(req);

        assertEquals("jwt-token-mozo", res.token());
        assertEquals("ROLE_CAMARERO", res.rolPrincipal());
    }

    @Test
    void registrar_unirseEquipo_rechazaRolAdminOCodigoInexistente() {
        Restaurante rest = new Restaurante();
        rest.setId(5L);
        rest.setCodigoInvitacion("PIZZ-A8F2");

        RegistroRequest reqAdmin = new RegistroRequest(
                "intruso", "secret123", "UNIRSE_EQUIPO", null, "PIZZ-A8F2", "ROLE_ADMIN"
        );
        when(usuarioRepository.findByUsername("intruso")).thenReturn(Optional.empty());
        when(repositorioRestaurante.findByCodigoInvitacionIgnoreCase("PIZZ-A8F2")).thenReturn(Optional.of(rest));

        assertThrows(IllegalArgumentException.class, () -> servicioLogin.registrar(reqAdmin));
        verify(usuarioRepository, never()).save(any());

        RegistroRequest reqCodigoMalo = new RegistroRequest(
                "mozo2", "secret123", "UNIRSE_EQUIPO", null, "XXXX-0000", "ROLE_COCINERO"
        );
        when(usuarioRepository.findByUsername("mozo2")).thenReturn(Optional.empty());
        when(repositorioRestaurante.findByCodigoInvitacionIgnoreCase("XXXX-0000")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> servicioLogin.registrar(reqCodigoMalo));
    }

    @Test
    void registrar_rechazaUsernameDuplicado() {
        RegistroRequest req = new RegistroRequest(
                "duplicado", "secret123", "CREAR_RESTAURANTE", "Local", null, null
        );
        when(usuarioRepository.findByUsername("duplicado")).thenReturn(Optional.of(new Usuario()));

        assertThrows(IllegalStateException.class, () -> servicioLogin.registrar(req));
        verify(repositorioRestaurante, never()).save(any());
        verify(usuarioRepository, never()).save(any());
    }
}
