package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Map;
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
