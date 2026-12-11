package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dominio.ServicioRestauranteImpl;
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
        restaurante.setNombre("La Esquina");
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("cocina@restaurante.com");
        when(servicioLogin.findByUsername("cocina@restaurante.com")).thenReturn(Optional.of(usuario));

        var response = controlador.getNombreRestaurante(authentication);

        assertEquals(new NombreRestauranteResponse("La Esquina"), response.getBody());
    }
}
