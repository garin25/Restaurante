package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Producto;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.List;
import java.util.Optional;

import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;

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
    void estadoRechazaUnAccessTokenQueNoPuedeDescifrarse() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        restaurante.setMpConectado(true);
        restaurante.setMpUserId("12345");
        restaurante.setMpAccessToken("token-invalido");
        when(repositorioRestaurante.findById(4L)).thenReturn(Optional.of(restaurante));

        assertEquals(
                new MercadoPagoService.EstadoMercadoPago(
                        false,
                        null,
                        "La conexión con Mercado Pago se venció o es inválida, volvé a conectarlo"
                ),
                servicio.obtenerEstado(4L)
        );
    }

    @Test
    void estadoRechazaUnAccessTokenAusenteAunqueElFlagEsteActivo() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        restaurante.setMpConectado(true);
        restaurante.setMpUserId("12345");
        when(repositorioRestaurante.findById(4L)).thenReturn(Optional.of(restaurante));

        assertEquals(
                new MercadoPagoService.EstadoMercadoPago(
                        false,
                        null,
                        "La conexión con Mercado Pago se venció o es inválida, volvé a conectarlo"
                ),
                servicio.obtenerEstado(4L)
        );
    }

    @Test
    void estadoSoloDevuelveConectadoSiElAccessTokenSePuedeDescifrar() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(4L);
        restaurante.setMpConectado(true);
        restaurante.setMpUserId("12345");
        restaurante.setMpAccessToken(servicio.cifrarToken("access-token"));
        when(repositorioRestaurante.findById(4L)).thenReturn(Optional.of(restaurante));

        assertEquals(
                new MercadoPagoService.EstadoMercadoPago(true, "12345", null),
                servicio.obtenerEstado(4L)
        );
    }

    @Test
    void pagoConsolidadoMarcaPedidosPagadosSinCerrarSusEstados() {
        RestClient.Builder restClientBuilder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restClientBuilder).build();
        MercadoPagoService servicioConMock = crearServicio(restClientBuilder.build());
        Restaurante restaurante = new Restaurante();
        restaurante.setId(7L);
        restaurante.setMpConectado(true);
        restaurante.setMpAccessToken(servicio.cifrarToken("access-token"));
        Pedido primero = new Pedido();
        primero.setId(21L);
        primero.setNumeroMesa(5);
        primero.setEstado(EstadoPedido.LISTO);
        primero.setPrecioFinal(100.0);
        Pedido segundo = new Pedido();
        segundo.setId(22L);
        segundo.setNumeroMesa(5);
        segundo.setEstado(EstadoPedido.EN_COCINA);
        segundo.setPrecioFinal(50.0);

        when(repositorioRestaurante.findById(7L)).thenReturn(Optional.of(restaurante));
        when(repositorioPedido.findByIdAndRestauranteIdWithLock(21L, 7L))
                .thenReturn(Optional.of(primero));
        when(repositorioPedido.findByIdAndRestauranteIdWithLock(22L, 7L))
                .thenReturn(Optional.of(segundo));
        when(repositorioPedido.marcarPedidosComoPagados(List.of(21L, 22L), 7L)).thenReturn(2);
        server.expect(requestTo("https://api.mercadopago.com/v1/payments/123"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        """
                                {
                                  "status": "approved",
                                  "external_reference": "mesa:5:21,22",
                                  "transaction_amount": 150,
                                  "currency_id": "ARS"
                                }
                                """,
                        MediaType.APPLICATION_JSON
                ));

        servicioConMock.procesarWebhook(7L, "123");

        assertTrue(primero.isPagado());
        assertTrue(segundo.isPagado());
        assertEquals(EstadoPedido.LISTO, primero.getEstado());
        assertEquals(EstadoPedido.EN_COCINA, segundo.getEstado());
        verify(repositorioPedido).marcarPedidosComoPagados(List.of(21L, 22L), 7L);
        server.verify();
    }

    @Test
    void preferenciaBuscaElRestaurantePorIdYDesconectaSiFallaLaRenovacion() {
        RestClient.Builder restClientBuilder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restClientBuilder).build();
        MercadoPagoService servicioConMock = crearServicio(restClientBuilder.build());
        Restaurante restaurante = prepararPedidoParaCobro();

        server.expect(requestTo("https://api.mercadopago.com/checkout/preferences"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(requestTo("https://api.mercadopago.com/oauth/token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":\"invalid_grant\"}"));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> servicioConMock.crearPreferencia(9L)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertEquals(
                "Para generar el QR el admin debe conectar su Mercado Pago",
                exception.getReason()
        );
        assertFalse(restaurante.isMpConectado());
        assertNull(restaurante.getMpAccessToken());
        assertNull(restaurante.getMpRefreshToken());
        assertNull(restaurante.getMpUserId());
        verify(repositorioRestaurante).findById(7L);
        server.verify();
    }

    @Test
    void preferenciaRenuevaElTokenYReintentaUnaVez() {
        RestClient.Builder restClientBuilder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restClientBuilder).build();
        MercadoPagoService servicioConMock = crearServicio(restClientBuilder.build());
        Restaurante restaurante = prepararPedidoParaCobro();

        server.expect(requestTo("https://api.mercadopago.com/checkout/preferences"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        server.expect(requestTo("https://api.mercadopago.com/oauth/token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"access_token\":\"access-token-renovado\",\"refresh_token\":\"refresh-renovado\"}",
                        MediaType.APPLICATION_JSON
                ));
        server.expect(requestTo("https://api.mercadopago.com/checkout/preferences"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"init_point\":\"https://checkout.example/pago\"}",
                        MediaType.APPLICATION_JSON
                ));

        assertEquals("https://checkout.example/pago", servicioConMock.crearPreferencia(9L));
        assertTrue(restaurante.isMpConectado());
        assertEquals("access-token-renovado", servicioConMock.descifrarToken(restaurante.getMpAccessToken()));
        assertEquals("refresh-renovado", servicioConMock.descifrarToken(restaurante.getMpRefreshToken()));
        server.verify();
    }

    @Test
    void crearPreferenciaSinMercadoPagoConectadoDevuelveMensajeClaroDeBadRequest() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(7L);
        Pedido pedido = new Pedido();
        pedido.setId(9L);
        pedido.setRestaurante(restaurante);
        when(repositorioRestaurante.findById(7L)).thenReturn(Optional.of(restaurante));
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

    private Restaurante prepararPedidoParaCobro() {
        Restaurante restaurantePedido = new Restaurante();
        restaurantePedido.setId(7L);

        Restaurante restaurantePersistido = new Restaurante();
        restaurantePersistido.setId(7L);
        restaurantePersistido.setPagoAlPedir(true);
        restaurantePersistido.setMpConectado(true);
        restaurantePersistido.setMpAccessToken(servicio.cifrarToken("access-token-vencido"));
        restaurantePersistido.setMpRefreshToken(servicio.cifrarToken("refresh-token"));
        restaurantePersistido.setMpUserId("12345");

        Producto producto = new Producto();
        producto.setNombre("Milanesa");
        DetallePedido detalle = new DetallePedido();
        detalle.setCantidad((byte) 1);
        detalle.setSubtotal(100.0);
        detalle.setProducto(producto);
        Pedido pedido = new Pedido();
        pedido.setId(9L);
        pedido.setRestaurante(restaurantePedido);
        pedido.setPrecioFinal(100.0);
        pedido.setDetalles(List.of(detalle));

        when(repositorioPedido.findById(9L)).thenReturn(Optional.of(pedido));
        when(repositorioRestaurante.findById(7L)).thenReturn(Optional.of(restaurantePersistido));
        return restaurantePersistido;
    }

    private MercadoPagoService crearServicio(RestClient restClient) {
        return new MercadoPagoService(
                repositorioRestaurante,
                repositorioPedido,
                pushNotificationService,
                messagingTemplate,
                "client-id",
                "client-secret",
                "https://backend.example/api/rest/mercadopago/callback",
                TOKEN_SECRET,
                "https://frontend.example",
                "https://backend.example",
                restClient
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
