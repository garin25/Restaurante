package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.MercadoPagoService;
import com.example.restaurante.dominio.ServicioCategoria;
import com.example.restaurante.dominio.ServicioRestaurante;
import com.example.restaurante.dominio.ServicioStock;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class ControladorPublicoTest {

    @Test
    void pagarMesaDevuelveElEnlaceDeCheckout() {
        MercadoPagoService mercadoPagoService = mock(MercadoPagoService.class);
        when(mercadoPagoService.crearPreferenciaMesa(12L, 5))
                .thenReturn("https://checkout.mercadopago.example/preference");
        ControladorPublico controller = crearController(mercadoPagoService);

        var response = controller.pagarMesa(12L, 5);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(
                Map.of("initPoint", "https://checkout.mercadopago.example/preference"),
                response.getBody()
        );
        verify(mercadoPagoService).crearPreferenciaMesa(12L, 5);
    }

    @Test
    void pagarMesaRechazaUnNumeroDeMesaInvalido() {
        MercadoPagoService mercadoPagoService = mock(MercadoPagoService.class);
        ControladorPublico controller = crearController(mercadoPagoService);

        var response = controller.pagarMesa(12L, 0);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        verifyNoInteractions(mercadoPagoService);
    }

    private ControladorPublico crearController(MercadoPagoService mercadoPagoService) {
        return new ControladorPublico(
                mock(RepositorioRestaurante.class),
                mock(RepositorioPedido.class),
                mercadoPagoService,
                mock(ServicioCategoria.class),
                mock(ServicioRestaurante.class),
                mock(ServicioStock.class),
                mock(SimpMessagingTemplate.class)
        );
    }
}
