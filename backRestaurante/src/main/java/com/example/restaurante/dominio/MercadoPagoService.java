package com.example.restaurante.dominio;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.http.HttpStatus;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@Service
public class MercadoPagoService {

    private static final Logger logger = LoggerFactory.getLogger(MercadoPagoService.class);
    private static final String OAUTH_URL = "https://auth.mercadopago.com.ar/authorization";
    private static final String API_URL = "https://api.mercadopago.com";
    private static final int GCM_IV_LENGTH = 12;
    private static final int STATE_TTL_SECONDS = 600;
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {};

    private final RepositorioRestaurante repositorioRestaurante;
    private final RepositorioPedido repositorioPedido;
    private final PushNotificationService pushNotificationService;
    private final SimpMessagingTemplate messagingTemplate;
    private final RestClient restClient = RestClient.create();
    private final SecureRandom secureRandom = new SecureRandom();
    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String tokenSecret;
    private final String frontendUrl;
    private final String backendUrl;

    public MercadoPagoService(
            RepositorioRestaurante repositorioRestaurante,
            RepositorioPedido repositorioPedido,
            PushNotificationService pushNotificationService,
            SimpMessagingTemplate messagingTemplate,
            @Value("${mercadopago.client-id:}") String clientId,
            @Value("${mercadopago.client-secret:}") String clientSecret,
            @Value("${mercadopago.redirect-uri:}") String redirectUri,
            @Value("${mercadopago.token-secret:}") String tokenSecret,
            @Value("${mercadopago.frontend-url:}") String frontendUrl,
            @Value("${mercadopago.backend-url:}") String backendUrl) {
        this.repositorioRestaurante = repositorioRestaurante;
        this.repositorioPedido = repositorioPedido;
        this.pushNotificationService = pushNotificationService;
        this.messagingTemplate = messagingTemplate;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.redirectUri = redirectUri;
        this.tokenSecret = tokenSecret;
        this.frontendUrl = frontendUrl;
        this.backendUrl = backendUrl;
    }

    public String crearUrlAutorizacion(Long restauranteId) {
        requerirConfiguracionOAuth();
        String state = crearState(restauranteId);
        return UriComponentsBuilder.fromUriString(OAUTH_URL)
                .queryParam("client_id", clientId)
                .queryParam("response_type", "code")
                .queryParam("platform_id", "mp")
                .queryParam("state", state)
                .queryParam("redirect_uri", redirectUri)
                .build()
                .encode()
                .toUriString();
    }

    public boolean procesarCallback(String code, String state) {
        if (!StringUtils.hasText(code)) {
            return false;
        }

        Long restauranteId;
        try {
            restauranteId = validarState(state);
        } catch (IllegalStateException | ResponseStatusException exception) {
            logger.error("No se pudo validar el state de Mercado Pago por configuración inválida.", exception);
            return false;
        }
        if (restauranteId == null) {
            logger.warn("Se rechazó un callback de Mercado Pago con state inválido o vencido.");
            return false;
        }

        try {
            requerirConfiguracionOAuth();
            Map<String, Object> respuesta = restClient.post()
                    .uri(API_URL + "/oauth/token")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "client_id", clientId,
                            "client_secret", clientSecret,
                            "grant_type", "authorization_code",
                            "code", code,
                            "redirect_uri", redirectUri
                    ))
                    .retrieve()
                    .body(MAP_TYPE);

            String accessToken = textoRequerido(respuesta, "access_token");
            String refreshToken = textoRequerido(respuesta, "refresh_token");
            String userId = textoRequerido(respuesta, "user_id");

            Restaurante restaurante = repositorioRestaurante.findById(restauranteId).orElse(null);
            if (restaurante == null) {
                logger.warn("El restaurante {} del callback de Mercado Pago ya no existe.", restauranteId);
                return false;
            }
            restaurante.setMpAccessToken(cifrarToken(accessToken));
            restaurante.setMpRefreshToken(cifrarToken(refreshToken));
            restaurante.setMpUserId(userId);
            restaurante.setMpConectado(true);
            repositorioRestaurante.save(restaurante);
            return true;
        } catch (RestClientException | ResponseStatusException | IllegalArgumentException | IllegalStateException
                 | DataAccessException exception) {
            logger.error("Falló la conexión OAuth con Mercado Pago para el restaurante {}.", restauranteId, exception);
            return false;
        }
    }

    public EstadoMercadoPago obtenerEstado(Long restauranteId) {
        Restaurante restaurante = obtenerRestaurante(restauranteId);
        return new EstadoMercadoPago(
                restaurante.isMpConectado(),
                restaurante.isMpConectado() ? restaurante.getMpUserId() : null
        );
    }

    public void desconectar(Long restauranteId) {
        Restaurante restaurante = obtenerRestaurante(restauranteId);
        restaurante.setMpAccessToken(null);
        restaurante.setMpRefreshToken(null);
        restaurante.setMpUserId(null);
        restaurante.setMpConectado(false);
        repositorioRestaurante.save(restaurante);
    }

    public String crearPreferencia(Long pedidoId) {
        Pedido pedido = repositorioPedido.findById(pedidoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado."));
        Restaurante restaurante = pedido.getRestaurante();
        if (restaurante == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido no pertenece a un restaurante.");
        }
        if (!restaurante.isMpConectado() || !StringUtils.hasText(restaurante.getMpAccessToken())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El restaurante no tiene Mercado Pago conectado.");
        }
        if (pedido.isPagado()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido ya está pagado.");
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (DetallePedido detalle : pedido.getDetalles()) {
            int cantidad = detalle.getCantidad() == null ? 0 : detalle.getCantidad().intValue();
            if (cantidad < 1 || detalle.getSubtotal() == null || detalle.getSubtotal() <= 0
                    || detalle.getProducto() == null
                    || !StringUtils.hasText(detalle.getProducto().getNombre())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido contiene un detalle inválido.");
            }
            BigDecimal precioUnitario = BigDecimal.valueOf(detalle.getSubtotal())
                    .divide(BigDecimal.valueOf(cantidad), 2, RoundingMode.HALF_UP);
            items.add(Map.of(
                    "title", detalle.getProducto().getNombre(),
                    "quantity", cantidad,
                    "unit_price", precioUnitario,
                    "currency_id", "ARS"
            ));
        }
        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido no tiene productos para pagar.");
        }

        Long restauranteId = restaurante.getId();
        String baseFrontendUrl = quitarBarraFinal(frontendUrl);
        String baseBackendUrl = quitarBarraFinal(backendUrl);
        Map<String, Object> body = Map.of(
                "items", items,
                "external_reference", pedidoId.toString(),
                "notification_url", baseBackendUrl + "/api/rest/mercadopago/webhook?restauranteId=" + restauranteId,
                "back_urls", Map.of(
                        "success", baseFrontendUrl + "/?payment=success",
                        "failure", baseFrontendUrl + "/?payment=failure",
                        "pending", baseFrontendUrl + "/?payment=pending"
                ),
                "auto_return", "approved"
        );

        try {
            Map<String, Object> respuesta = restClient.post()
                    .uri(API_URL + "/checkout/preferences")
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + descifrarToken(restaurante.getMpAccessToken()))
                    .body(body)
                    .retrieve()
                    .body(MAP_TYPE);
            return textoRequerido(respuesta, "init_point");
        } catch (RestClientException | IllegalStateException exception) {
            logger.error("Mercado Pago rechazó la preferencia del pedido {}.", pedidoId, exception);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo crear el pago en Mercado Pago.");
        }
    }

    public void procesarWebhook(Long restauranteId, String paymentId) {
        if (!StringUtils.hasText(paymentId) || !paymentId.matches("\\d+")) {
            return;
        }
        Restaurante restaurante = obtenerRestaurante(restauranteId);
        if (!restaurante.isMpConectado() || !StringUtils.hasText(restaurante.getMpAccessToken())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El restaurante no tiene Mercado Pago conectado.");
        }

        Map<String, Object> pago;
        try {
            pago = restClient.get()
                    .uri(API_URL + "/v1/payments/" + paymentId)
                    .header("Authorization", "Bearer " + descifrarToken(restaurante.getMpAccessToken()))
                    .retrieve()
                    .body(MAP_TYPE);
        } catch (RestClientException exception) {
            logger.error("No se pudo consultar el pago {} recibido por webhook.", paymentId, exception);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo consultar el pago en Mercado Pago.");
        }

        if (pago == null || !"approved".equals(textoOpcional(pago, "status"))) {
            return;
        }

        Long pedidoId;
        try {
            pedidoId = Long.valueOf(textoRequerido(pago, "external_reference"));
        } catch (IllegalArgumentException | IllegalStateException exception) {
            logger.warn("Pago aprobado de Mercado Pago sin external_reference de pedido válido.");
            return;
        }

        Pedido pedido = repositorioPedido.findByIdAndRestauranteId(pedidoId, restauranteId).orElse(null);
        if (pedido == null) {
            logger.warn("El pago {} referencia un pedido que no pertenece al restaurante {}.", paymentId, restauranteId);
            return;
        }
        if (!montoCoincide(pago, pedido)) {
            logger.warn("El monto del pago {} no coincide con el pedido {}.", paymentId, pedidoId);
            return;
        }
        if (repositorioPedido.marcarComoPagado(pedidoId, restauranteId) == 0) {
            return;
        }

        Pedido pedidoPagado = repositorioPedido.findByIdAndRestauranteId(pedidoId, restauranteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado."));
        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoPagado
        );
        pushNotificationService.enviarNotificacion(
                restauranteId,
                List.of(RolNombre.ROLE_ADMIN.name(), RolNombre.ROLE_CAMARERO.name()),
                "Pago recibido",
                "El pedido #" + pedidoId + " fue pagado.",
                "/pedidos"
        );
    }

    String cifrarToken(String token) {
        byte[] iv = new byte[GCM_IV_LENGTH];
        secureRandom.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(claveToken(), "AES"), new GCMParameterSpec(128, iv));
            byte[] cifrado = cipher.doFinal(token.getBytes(StandardCharsets.UTF_8));
            Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
            return encoder.encodeToString(iv) + "." + encoder.encodeToString(cifrado);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("No se pudo cifrar el token de Mercado Pago.", exception);
        }
    }

    String descifrarToken(String tokenCifrado) {
        try {
            String[] partes = tokenCifrado.split("\\.", 2);
            if (partes.length != 2) {
                throw new IllegalArgumentException("Formato cifrado inválido.");
            }
            Base64.Decoder decoder = Base64.getUrlDecoder();
            byte[] iv = decoder.decode(partes[0]);
            if (iv.length != GCM_IV_LENGTH) {
                throw new IllegalArgumentException("IV inválido.");
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(claveToken(), "AES"), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(decoder.decode(partes[1])), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw new IllegalStateException("No se pudo descifrar el token de Mercado Pago.", exception);
        }
    }

    String crearState(Long restauranteId) {
        if (restauranteId == null || restauranteId < 1) {
            throw new IllegalArgumentException("El restaurante debe ser válido.");
        }
        byte[] nonce = new byte[18];
        secureRandom.nextBytes(nonce);
        String payload = restauranteId + ":" + (Instant.now().getEpochSecond() + STATE_TTL_SECONDS)
                + ":" + Base64.getUrlEncoder().withoutPadding().encodeToString(nonce);
        String firmado = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        return firmado + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(firmar(firmado));
    }

    Long validarState(String state) {
        if (!StringUtils.hasText(state)) {
            return null;
        }
        try {
            String[] partes = state.split("\\.", 2);
            if (partes.length != 2
                    || !MessageDigest.isEqual(firmar(partes[0]), Base64.getUrlDecoder().decode(partes[1]))) {
                return null;
            }
            String payload = new String(Base64.getUrlDecoder().decode(partes[0]), StandardCharsets.UTF_8);
            String[] valores = payload.split(":", 3);
            if (valores.length != 3 || Long.parseLong(valores[1]) < Instant.now().getEpochSecond()) {
                return null;
            }
            Long restauranteId = Long.valueOf(valores[0]);
            return restauranteId > 0 ? restauranteId : null;
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private byte[] firmar(String valor) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update("oauth-state:".getBytes(StandardCharsets.UTF_8));
            mac.init(new SecretKeySpec(digest.digest(claveToken()), "HmacSHA256"));
            return mac.doFinal(valor.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("No se pudo firmar el state de Mercado Pago.", exception);
        }
    }

    private byte[] claveToken() {
        byte[] bytes = tokenSecret.getBytes(StandardCharsets.UTF_8);
        if (tokenSecret.length() != 32 || bytes.length != 32) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "MP_TOKEN_SECRET debe tener exactamente 32 caracteres ASCII."
            );
        }
        return bytes;
    }

    private void requerirConfiguracionOAuth() {
        if (!StringUtils.hasText(clientId) || !StringUtils.hasText(clientSecret) || !StringUtils.hasText(redirectUri)) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "La integración OAuth de Mercado Pago no está configurada."
            );
        }
    }

    private Restaurante obtenerRestaurante(Long restauranteId) {
        return repositorioRestaurante.findById(restauranteId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Restaurante no encontrado."));
    }

    String textoRequerido(Map<String, Object> json, String campo) {
        String valor = textoOpcional(json, campo);
        if (!StringUtils.hasText(valor)) {
            throw new IllegalStateException("Mercado Pago no devolvió el campo requerido " + campo + ".");
        }
        return valor;
    }

    private String textoOpcional(Map<String, Object> json, String campo) {
        Object valor = json == null ? null : json.get(campo);
        return valor instanceof String || valor instanceof Number ? String.valueOf(valor) : null;
    }

    private boolean montoCoincide(Map<String, Object> pago, Pedido pedido) {
        BigDecimal monto = decimalOpcional(pago.get("transaction_amount"));
        if (monto == null || pedido.getPrecioFinal() == null) {
            return false;
        }
        return "ARS".equals(textoOpcional(pago, "currency_id"))
                && monto.compareTo(BigDecimal.valueOf(pedido.getPrecioFinal())) == 0;
    }

    private BigDecimal decimalOpcional(Object valor) {
        if (!(valor instanceof Number) && !(valor instanceof String)) {
            return null;
        }
        try {
            return new BigDecimal(valor.toString());
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private String quitarBarraFinal(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    public record EstadoMercadoPago(boolean conectado, String userId) {
    }
}
