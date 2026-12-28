package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MercadoPagoServiceTest {

    private static final String TOKEN_SECRET = "0123456789abcdef0123456789abcdef";

    @Mock
    private RepositorioRestaurante repositorioRestaurante;
    @Mock
    private RepositorioPedido repositorioPedido;
    @Mock
    private PushNotificationService pushNotificationService;
    @Mock
    private SimpMessagingTemplate messagingTemplate;

    private MercadoPagoService servicio;

    @BeforeEach
    void setUp() {
        servicio = new MercadoPagoService(
                repositorioRestaurante,
                repositorioPedido,
                pushNotificationService,
                messagingTemplate,
                "client-id",
                "client-secret",
                "https://backend.example/api/rest/mercadopago/callback",
                TOKEN_SECRET,
                "https://frontend.example",
                "https://backend.example"
        );
    }

    @Test
    void cifradoDeTokensEsReversibleYNoGuardaElTextoPlano() {
        String token = "access-token-de-prueba";

        String cifrado = servicio.cifrarToken(token);

        assertNotEquals(token, cifrado);
        assertEquals(token, servicio.descifrarToken(cifrado));
    }

    @Test
    void stateEstaFirmadoYAsociadoAlRestaurante() {
        String state = servicio.crearState(42L);
        char primerCaracter = state.charAt(0) == 'A' ? 'B' : 'A';
        String stateAlterado = primerCaracter + state.substring(1);

        assertEquals(42L, servicio.validarState(state));
        assertNull(servicio.validarState(stateAlterado));
    }

    @Test
    void leeLosCamposOAuthDesdeUnMapaInclusoConUserIdNumerico() {
        Map<String, Object> respuesta = Map.of(
                "access_token", "access-token",
                "refresh_token", "refresh-token",
                "user_id", 12345L
        );

        assertEquals("access-token", servicio.textoRequerido(respuesta, "access_token"));
        assertEquals("refresh-token", servicio.textoRequerido(respuesta, "refresh_token"));
        assertEquals("12345", servicio.textoRequerido(respuesta, "user_id"));
    }

    @Test
    void unRestauranteSinMercadoPagoTieneEstadoDesconectado() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        when(repositorioRestaurante.findById(4L)).thenReturn(Optional.of(restaurante));

        assertEquals(
                new MercadoPagoService.EstadoMercadoPago(false, null),
                servicio.obtenerEstado(4L)
        );
    }

    @Test
    void crearPreferenciaSinMercadoPagoConectadoDevuelveMensajeClaroDeBadRequest() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(7L);
        Pedido pedido = new Pedido();
        pedido.setId(9L);
        pedido.setRestaurante(restaurante);
        when(repositorioPedido.findById(9L)).thenReturn(Optional.of(pedido));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> servicio.crearPreferencia(9L)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertEquals(
                "Para generar el QR el admin debe conectar su Mercado Pago",
                exception.getReason()
        );
    }

    @Test
    void referenciaDeMesaIncluyeLosIdsOrdenadosDeTodosSusPedidos() {
        Pedido segundo = new Pedido();
        segundo.setId(12L);
        segundo.setNumeroMesa(4);
        Pedido primero = new Pedido();
        primero.setId(3L);
        primero.setNumeroMesa(4);

        assertEquals("mesa:4:3,12", servicio.crearReferenciaPago(List.of(segundo, primero)));
    }

    @Test
    void backUrlVuelveALaCartaConMesaYEstadoDePago() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(8L);
        Pedido pedido = new Pedido();
        pedido.setRestaurante(restaurante);
        pedido.setNumeroMesa(5);

        assertEquals(
                "https://frontend.example/carta/8?mesa=5&pago=ok",
                servicio.crearUrlCarta("https://frontend.example", pedido, "ok")
        );
    }

    @Test
    void obtenerPedidosDeMesaExcluyeLosQueYaEstanPagados() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(3L);
        Pedido pendiente = new Pedido();
        pendiente.setId(21L);
        Pedido pagado = new Pedido();
        pagado.setId(22L);
        pagado.setPagado(true);
        when(repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                3L,
                5,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        )).thenReturn(List.of(pendiente, pagado));

        assertEquals(
                List.of(pendiente),
                servicio.obtenerPedidosNoPagadosDeMesa(restaurante, 5)
        );
    }

    @Test
    void tokensDeMercadoPagoNoSeIncluyenEnJsonDeRestaurante() throws Exception {
        Restaurante restaurante = new Restaurante();
        restaurante.setMpAccessToken("token-cifrado-access");
        restaurante.setMpRefreshToken("token-cifrado-refresh");
        restaurante.setMpUserId("12345");
        restaurante.setMpConectado(true);

        String json = new ObjectMapper().writeValueAsString(restaurante);

        assertFalse(json.contains("mpAccessToken"));
        assertFalse(json.contains("mpRefreshToken"));
        assertFalse(json.contains("token-cifrado"));
        assertFalse(json.contains("mpUserId"));
    }
}
