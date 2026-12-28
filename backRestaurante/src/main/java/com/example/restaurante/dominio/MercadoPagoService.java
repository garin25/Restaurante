package com.example.restaurante.dominio;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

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
    private final RestClient restClient;
    private final SecureRandom secureRandom = new SecureRandom();
    private final String clientId;
    private final String clientSecret;
    private final String redirectUri;
    private final String tokenSecret;
    private final String frontendUrl;
    private final String backendUrl;

    @Autowired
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
        this(
                repositorioRestaurante,
                repositorioPedido,
                pushNotificationService,
                messagingTemplate,
                clientId,
                clientSecret,
                redirectUri,
                tokenSecret,
                frontendUrl,
                backendUrl,
                RestClient.create()
        );
    }

    MercadoPagoService(
            RepositorioRestaurante repositorioRestaurante,
            RepositorioPedido repositorioPedido,
            PushNotificationService pushNotificationService,
            SimpMessagingTemplate messagingTemplate,
            String clientId,
            String clientSecret,
            String redirectUri,
            String tokenSecret,
            String frontendUrl,
            String backendUrl,
            RestClient restClient) {
        this.repositorioRestaurante = repositorioRestaurante;
        this.repositorioPedido = repositorioPedido;
        this.pushNotificationService = pushNotificationService;
        this.messagingTemplate = messagingTemplate;
        this.restClient = restClient;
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
        if (!restaurante.isMpConectado()) {
            return new EstadoMercadoPago(false, null, null);
        }
        if (!StringUtils.hasText(restaurante.getMpAccessToken())) {
            logger.warn("El restaurante {} figura conectado a Mercado Pago pero no tiene access token.", restauranteId);
            return estadoMercadoPagoInvalido();
        }
        try {
            if (!StringUtils.hasText(descifrarToken(restaurante.getMpAccessToken()))) {
                throw new IllegalStateException("El access token de Mercado Pago está vacío.");
            }
            return new EstadoMercadoPago(true, restaurante.getMpUserId(), null);
        } catch (IllegalStateException | ResponseStatusException exception) {
            logger.error("No se pudo validar el access token de Mercado Pago para el restaurante {}.",
                    restauranteId, exception);
            return estadoMercadoPagoInvalido();
        }
    }

    public void desconectar(Long restauranteId) {
        Restaurante restaurante = obtenerRestaurante(restauranteId);
        limpiarConexionMercadoPago(restaurante);
    }

    private void limpiarConexionMercadoPago(Restaurante restaurante) {
        restaurante.setMpAccessToken(null);
        restaurante.setMpRefreshToken(null);
        restaurante.setMpUserId(null);
        restaurante.setMpConectado(false);
        repositorioRestaurante.save(restaurante);
    }

    public String crearPreferencia(Long pedidoId) {
        Pedido pedido = repositorioPedido.findById(pedidoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido no encontrado."));
        Restaurante restaurantePedido = pedido.getRestaurante();
        if (restaurantePedido == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido no pertenece a un restaurante.");
        }
        Restaurante restaurante = obtenerRestaurante(restaurantePedido.getId());
        validarMercadoPagoConectado(restaurante);
        List<Pedido> pedidosParaPagar;
        if (!restaurante.isPagoAlPedir() && pedido.getNumeroMesa() != null) {
            pedidosParaPagar = obtenerPedidosNoPagadosDeMesa(restaurante, pedido.getNumeroMesa());
        } else {
            if (pedido.isPagado()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido ya está pagado.");
            }
            pedidosParaPagar = List.of(pedido);
        }
        return crearPreferencia(pedidosParaPagar, crearReferenciaPago(pedidosParaPagar), restaurante);
    }

    public String crearPreferenciaMesa(Long restauranteId, Integer numeroMesa) {
        if (numeroMesa == null || numeroMesa < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El número de mesa debe ser válido.");
        }
        Restaurante restaurante = obtenerRestaurante(restauranteId);
        validarMercadoPagoConectado(restaurante);
        if (restaurante.isPagoAlPedir()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Este restaurante cobra cada pedido por separado."
            );
        }
        List<Pedido> pedidosParaPagar = obtenerPedidosNoPagadosDeMesa(restaurante, numeroMesa);
        return crearPreferencia(pedidosParaPagar, crearReferenciaPago(pedidosParaPagar), restaurante);
    }

    private String crearPreferencia(
            List<Pedido> pedidos,
            String referenciaPago,
            Restaurante restaurante) {
        Pedido pedidoContexto = pedidos.get(0);
        Long restauranteId = restaurante.getId();

        List<Map<String, Object>> items = new ArrayList<>();
        for (Pedido pedido : pedidos) {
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
        }
        if (items.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El pedido no tiene productos para pagar.");
        }

        String baseFrontendUrl = quitarBarraFinal(frontendUrl);
        String baseBackendUrl = quitarBarraFinal(backendUrl);

        Map<String, Object> backUrls = new java.util.HashMap<>();
        backUrls.put("success", crearUrlCarta(baseFrontendUrl, pedidoContexto, "ok"));
        backUrls.put("pending", crearUrlCarta(baseFrontendUrl, pedidoContexto, "pendiente"));
        backUrls.put("failure", crearUrlCarta(baseFrontendUrl, pedidoContexto, "error"));
        Map<String, Object> body = Map.of(
                "items", items,
                "external_reference", referenciaPago,
                "notification_url", baseBackendUrl + "/api/rest/mercadopago/webhook?restauranteId=" + restauranteId,
                "back_urls", backUrls,
                "auto_return", "approved"
        );

        String accessToken = obtenerAccessToken(restaurante);
        try {
            return enviarPreferencia(body, accessToken);
        } catch (HttpClientErrorException.Unauthorized unauthorized) {
            logger.warn("Mercado Pago rechazó el access token del restaurante {} con HTTP 401; se renovará.",
                    restauranteId, unauthorized);
            String accessTokenRenovado = renovarAccessToken(restaurante);
            if (!StringUtils.hasText(accessTokenRenovado)) {
                throw errorMercadoPagoDesconectado();
            }
            try {
                return enviarPreferencia(body, accessTokenRenovado);
            } catch (HttpClientErrorException.Unauthorized unauthorizedRenovado) {
                logger.error("Mercado Pago rechazó también el access token renovado del restaurante {}.",
                        restauranteId, unauthorizedRenovado);
                limpiarConexionMercadoPago(restaurante);
                throw errorMercadoPagoDesconectado();
            } catch (RestClientException | IllegalStateException exception) {
                logger.error("Falló la creación de preferencia tras renovar el token del restaurante {}.",
                        restauranteId, exception);
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "No se pudo crear el pago en Mercado Pago.",
                        exception
                );
            }
        } catch (RestClientException | IllegalStateException exception) {
            logger.error("Mercado Pago rechazó la preferencia de pago {}.", referenciaPago, exception);
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "No se pudo crear el pago en Mercado Pago.",
                    exception
            );
        }
    }

    private void validarMercadoPagoConectado(Restaurante restaurante) {
        if (!restaurante.isMpConectado() || !StringUtils.hasText(restaurante.getMpAccessToken())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Para generar el QR el admin debe conectar su Mercado Pago"
            );
        }
    }

    private String obtenerAccessToken(Restaurante restaurante) {
        validarMercadoPagoConectado(restaurante);
        try {
            String accessToken = descifrarToken(restaurante.getMpAccessToken());
            if (!StringUtils.hasText(accessToken)) {
                throw new IllegalStateException("El access token de Mercado Pago está vacío.");
            }
            return accessToken;
        } catch (IllegalStateException | ResponseStatusException exception) {
            logger.error("No se pudo leer o descifrar el access token de Mercado Pago para el restaurante {}.",
                    restaurante.getId(), exception);
            throw errorMercadoPagoDesconectado();
        }
    }

    private String enviarPreferencia(Map<String, Object> body, String accessToken) {
        Map<String, Object> respuesta = restClient.post()
                .uri(API_URL + "/checkout/preferences")
                .contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + accessToken)
                .body(body)
                .retrieve()
                .body(MAP_TYPE);
        return textoRequerido(respuesta, "init_point");
    }

    private String renovarAccessToken(Restaurante restaurante) {
        String accessToken;
        String accessTokenCifrado;
        String refreshTokenCifrado;
        try {
            if (!StringUtils.hasText(restaurante.getMpRefreshToken())) {
                throw new IllegalStateException("No hay refresh token de Mercado Pago guardado.");
            }
            String refreshToken = descifrarToken(restaurante.getMpRefreshToken());
            if (!StringUtils.hasText(refreshToken)) {
                throw new IllegalStateException("El refresh token de Mercado Pago está vacío.");
            }
            requerirConfiguracionOAuth();
            Map<String, Object> respuesta = restClient.post()
                    .uri(API_URL + "/oauth/token")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "client_id", clientId,
                            "client_secret", clientSecret,
                            "grant_type", "refresh_token",
                            "refresh_token", refreshToken
                    ))
                    .retrieve()
                    .body(MAP_TYPE);

            accessToken = textoRequerido(respuesta, "access_token");
            String nuevoRefreshToken = textoOpcional(respuesta, "refresh_token");
            accessTokenCifrado = cifrarToken(accessToken);
            refreshTokenCifrado = StringUtils.hasText(nuevoRefreshToken)
                    ? cifrarToken(nuevoRefreshToken)
                    : restaurante.getMpRefreshToken();
        } catch (RestClientException | ResponseStatusException | IllegalStateException exception) {
            logger.error("Falló la renovación del token de Mercado Pago para el restaurante {}.",
                    restaurante.getId(), exception);
            limpiarConexionMercadoPago(restaurante);
            return null;
        }

        restaurante.setMpAccessToken(accessTokenCifrado);
        restaurante.setMpRefreshToken(refreshTokenCifrado);
        restaurante.setMpConectado(true);
        repositorioRestaurante.save(restaurante);
        return accessToken;
    }

    private ResponseStatusException errorMercadoPagoDesconectado() {
        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Para generar el QR el admin debe conectar su Mercado Pago"
        );
    }

    private EstadoMercadoPago estadoMercadoPagoInvalido() {
        return new EstadoMercadoPago(
                false,
                null,
                "La conexión con Mercado Pago se venció o es inválida, volvé a conectarlo"
        );
    }

    List<Pedido> obtenerPedidosNoPagadosDeMesa(Restaurante restaurante, Integer numeroMesa) {
        List<Pedido> pedidos = repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                        restaurante.getId(),
                        numeroMesa,
                        List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
                ).stream()
                .filter(pedido -> !pedido.isPagado())
                .toList();
        if (pedidos.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "No hay pedidos pendientes de pago para esta mesa."
            );
        }
        return pedidos;
    }

    String crearReferenciaPago(List<Pedido> pedidos) {
        Pedido primero = pedidos.get(0);
        if (pedidos.size() == 1) {
            return primero.getId().toString();
        }
        String ids = pedidos.stream()
                .map(Pedido::getId)
                .sorted()
                .map(String::valueOf)
                .collect(java.util.stream.Collectors.joining(","));
        return "mesa:" + primero.getNumeroMesa() + ":" + ids;
    }

    String crearUrlCarta(String baseFrontendUrl, Pedido pedido, String resultado) {
        UriComponentsBuilder builder = UriComponentsBuilder
                .fromUriString(baseFrontendUrl + "/carta/" + pedido.getRestaurante().getId());
        if (pedido.getNumeroMesa() != null) {
            builder.queryParam("mesa", pedido.getNumeroMesa());
        }
        return builder.queryParam("pago", resultado).build().encode().toUriString();
    }

    @Transactional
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

        List<Pedido> pedidos;
        try {
            pedidos = resolverPedidosPago(textoRequerido(pago, "external_reference"), restauranteId);
        } catch (IllegalArgumentException | IllegalStateException exception) {
            logger.warn("Pago aprobado de Mercado Pago sin external_reference de pedido válido.");
            return;
        }
        if (pedidos.isEmpty() || pedidos.stream().anyMatch(Pedido::isPagado)
                || !montoCoincide(pago, pedidos)) {
            logger.warn("El monto del pago {} no coincide con pedidos pendientes del restaurante {}.", paymentId, restauranteId);
            return;
        }
        List<Long> ids = pedidos.stream().map(Pedido::getId).toList();
        if (repositorioPedido.marcarPedidosComoPagados(ids, restauranteId) != pedidos.size()) {
            return;
        }

        pedidos.forEach(pedido -> pedido.setPagado(true));
        for (Pedido pedidoPagado : pedidos) {
            messagingTemplate.convertAndSend(
                    "/topic/restaurante/" + restauranteId + "/pedidos",
                    pedidoPagado
            );
        }
        Integer numeroMesa = pedidos.get(0).getNumeroMesa();
        String detallePago = numeroMesa == null ? "Se recibió un pago."
                : "Se recibió un pago para la mesa #" + numeroMesa + ".";
        pushNotificationService.enviarNotificacion(
                restauranteId,
                List.of(RolNombre.ROLE_ADMIN.name(), RolNombre.ROLE_CAMARERO.name()),
                "Pago recibido",
                detallePago,
                "/pedidos"
        );
    }

    private List<Pedido> resolverPedidosPago(String referencia, Long restauranteId) {
        if (referencia.matches("\\d+")) {
            Long pedidoId = Long.valueOf(referencia);
            return repositorioPedido.findByIdAndRestauranteIdWithLock(pedidoId, restauranteId)
                    .map(List::of)
                    .orElse(List.of());
        }
        if (!referencia.startsWith("mesa:")) {
            return List.of();
        }
        String[] partes = referencia.split(":", 3);
        if (partes.length != 3) {
            return List.of();
        }
        int numeroMesa = Integer.parseInt(partes[1]);
        List<Long> ids = java.util.Arrays.stream(partes[2].split(","))
                .map(Long::valueOf)
                .distinct()
                .sorted()
                .toList();
        if (ids.isEmpty()) {
            return List.of();
        }
        List<Pedido> pedidos = new ArrayList<>();
        for (Long id : ids) {
            Pedido pedido = repositorioPedido.findByIdAndRestauranteIdWithLock(id, restauranteId).orElse(null);
            if (pedido == null || pedido.getNumeroMesa() == null || numeroMesa != pedido.getNumeroMesa()) {
                return List.of();
            }
            pedidos.add(pedido);
        }
        return pedidos;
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
            logger.error("Falló el descifrado AES-GCM de un token de Mercado Pago.", exception);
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

    private boolean montoCoincide(Map<String, Object> pago, List<Pedido> pedidos) {
        BigDecimal monto = decimalOpcional(pago.get("transaction_amount"));
        if (monto == null || pedidos.stream().anyMatch(pedido -> pedido.getPrecioFinal() == null)) {
            return false;
        }
        BigDecimal total = pedidos.stream()
                .map(pedido -> BigDecimal.valueOf(pedido.getPrecioFinal()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return "ARS".equals(textoOpcional(pago, "currency_id"))
                && monto.compareTo(total) == 0;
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

    public record EstadoMercadoPago(boolean conectado, String userId, String error) {
        public EstadoMercadoPago(boolean conectado, String userId) {
            this(conectado, userId, null);
        }
    }
}
