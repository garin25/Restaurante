package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dominio.ServicioRestauranteImpl;
import com.example.restaurante.dto.MiRestauranteResponse;
import com.example.restaurante.dto.PersonalizacionRestauranteRequest;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.dto.NombreRestauranteResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.Authentication;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ControladorRestauranteTest {

    @Mock
    private ServicioRestauranteImpl servicioRestaurante;
    @Mock
    private ServicioLoginImpl servicioLogin;
    @Mock
    private Authentication authentication;

    @InjectMocks
    private ControladorRestaurante controlador;

    @Test
    void getNombreRestauranteDevuelveSoloElNombreDelRestauranteAutenticado() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        restaurante.setNombre("La Esquina");
        restaurante.setLogoUrl("https://example.com/logo.png");
        restaurante.setColorPrimario("#112233");
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("cocina@restaurante.com");
        when(servicioLogin.findByUsername("cocina@restaurante.com")).thenReturn(Optional.of(usuario));

        var response = controlador.getNombreRestaurante(authentication);

        assertEquals(new NombreRestauranteResponse("La Esquina"), response.getBody());
    }

    @Test
    void getMiRestauranteIncluyeLaPersonalizacion() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        restaurante.setNombre("La Esquina");
        restaurante.setSlug("la-esquina");
        restaurante.setCodigoInvitacion("ESQU-1234");
        restaurante.setLogoUrl("https://example.com/logo.png");
        restaurante.setColorPrimario("#112233");
        restaurante.setColorSecundario("#445566");
        restaurante.setTipografia("Inter");
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("admin@restaurante.com");
        when(servicioLogin.findByUsername("admin@restaurante.com")).thenReturn(Optional.of(usuario));

        var response = controlador.getMiRestaurante(authentication);

        assertEquals(new MiRestauranteResponse(
                1L,
                "La Esquina",
                "la-esquina",
                "ESQU-1234",
                "https://example.com/logo.png",
                "#112233",
                "#445566",
                "Inter",
                false
        ), response.getBody());
    }

    @Test
    void actualizarPersonalizacionUsaElRestauranteDelUsuarioAutenticado() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        restaurante.setNombre("La Esquina");
        restaurante.setSlug("la-esquina");
        restaurante.setCodigoInvitacion("ESQU-1234");
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("admin@restaurante.com");
        when(servicioLogin.findByUsername("admin@restaurante.com")).thenReturn(Optional.of(usuario));

        PersonalizacionRestauranteRequest request =
                new PersonalizacionRestauranteRequest(null, "#112233", "#445566", "Poppins");
        Restaurante actualizado = new Restaurante();
        actualizado.setId(1L);
        actualizado.setNombre("La Esquina");
        actualizado.setSlug("la-esquina");
        actualizado.setCodigoInvitacion("ESQU-1234");
        actualizado.setColorPrimario("#112233");
        actualizado.setColorSecundario("#445566");
        actualizado.setTipografia("Poppins");
        when(servicioRestaurante.actualizarPersonalizacion(1L, request)).thenReturn(actualizado);

        var response = controlador.actualizarPersonalizacion(request, authentication);

        assertEquals(new MiRestauranteResponse(
                1L,
                "La Esquina",
                "la-esquina",
                "ESQU-1234",
                null,
                "#112233",
                "#445566",
                "Poppins",
                false
        ), response.getBody());
    }
}
