package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.MercadoPagoService;
import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MercadoPagoControllerTest {

    @Mock
    private MercadoPagoService mercadoPagoService;
    @Mock
    private ServicioLoginImpl servicioLogin;
    @Mock
    private Authentication authentication;

    @Test
    void estadoDevuelveOkCuandoElRestauranteTodaviaNoConectoMercadoPago() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("admin4");
        when(servicioLogin.findByUsername("admin4")).thenReturn(Optional.of(usuario));
        when(mercadoPagoService.obtenerEstado(4L))
                .thenReturn(new MercadoPagoService.EstadoMercadoPago(false, null));
        MercadoPagoController controller =
                new MercadoPagoController(mercadoPagoService, servicioLogin, "https://frontend.example");

        var response = controller.obtenerEstado(authentication);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(new MercadoPagoService.EstadoMercadoPago(false, null), response.getBody());
    }

    @Test
    void pagarPedidoDevuelveMensajeRealCuandoFallaLaCreacionDePreferencia() {
        when(mercadoPagoService.crearPreferencia(12L))
                .thenThrow(new IllegalStateException("Credenciales de Mercado Pago inválidas"));
        MercadoPagoController controller =
                new MercadoPagoController(mercadoPagoService, servicioLogin, "https://frontend.example");

        var response = controller.pagarPedido(12L);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Credenciales de Mercado Pago inválidas", response.getBody().get("mensaje"));
    }

    @Test
    void pagarMesaDevuelveMensajeRealCuandoFallaElPagoConsolidado() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        Usuario usuario = new Usuario();
        usuario.setRestaurante(restaurante);
        when(authentication.getName()).thenReturn("admin4");
        when(servicioLogin.findByUsername("admin4")).thenReturn(Optional.of(usuario));
        doThrow(new IllegalStateException("No se pudo crear el pago consolidado"))
                .when(mercadoPagoService).crearPreferenciaMesa(4L, 2);
        MercadoPagoController controller =
                new MercadoPagoController(mercadoPagoService, servicioLogin, "https://frontend.example");

        var response = controller.pagarMesa(2, authentication);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("No se pudo crear el pago consolidado", response.getBody().get("mensaje"));
    }
}
