package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.MercadoPagoService;
import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.entidades.Usuario;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.Map;

@RestController
@RequestMapping("/api/rest")
public class MercadoPagoController {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoController.class);

    private final MercadoPagoService mercadoPagoService;
    private final ServicioLoginImpl servicioLogin;
    private final String frontendUrl;

    public MercadoPagoController(
            MercadoPagoService mercadoPagoService,
            ServicioLoginImpl servicioLogin,
            @Value("${mercadopago.frontend-url}") String frontendUrl) {
        this.mercadoPagoService = mercadoPagoService;
        this.servicioLogin = servicioLogin;
        this.frontendUrl = frontendUrl;
    }

    @GetMapping("/admin/mercadopago/conectar")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<Map<String, String>> conectar(Authentication authentication) {
        Long restauranteId = obtenerRestauranteId(authentication);
        return ResponseEntity.ok(Map.of("url", mercadoPagoService.crearUrlAutorizacion(restauranteId)));
    }

    @GetMapping("/admin/mercadopago/estado")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<MercadoPagoService.EstadoMercadoPago> obtenerEstado(Authentication authentication) {
        Long restauranteId = obtenerRestauranteId(authentication);
        return ResponseEntity.ok(mercadoPagoService.obtenerEstado(restauranteId));
    }

    @DeleteMapping("/admin/mercadopago/desconectar")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<Void> desconectar(Authentication authentication) {
        Long restauranteId = obtenerRestauranteId(authentication);
        mercadoPagoService.desconectar(restauranteId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/mercadopago/callback")
    public ResponseEntity<Void> callback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error) {
        boolean conectado = error == null && mercadoPagoService.procesarCallback(code, state);
        String resultado = conectado ? "ok" : "error";
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(normalizarFrontendUrl() + "/admin?mp=" + resultado))
                .build();
    }

    @PostMapping("/pedidos/{pedidoId}/pagar")
    public ResponseEntity<Map<String, String>> pagarPedido(@PathVariable Long pedidoId) {
        try {
            return ResponseEntity.ok(Map.of("initPoint", mercadoPagoService.crearPreferencia(pedidoId)));
        } catch (Exception ex) {
            log.error("Error al crear preferencia de pago para pedido {}: {}", pedidoId, ex.getMessage(), ex);
            return respuestaErrorPago(ex);
        }
    }

    @PostMapping("/mesas/{numeroMesa}/pagar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE', 'CAMARERO')")
    public ResponseEntity<Map<String, String>> pagarMesa(
            @PathVariable Integer numeroMesa,
            Authentication authentication) {
        Long restauranteId = null;
        try {
            restauranteId = obtenerRestauranteId(authentication);
            return ResponseEntity.ok(Map.of(
                    "initPoint",
                    mercadoPagoService.crearPreferenciaMesa(restauranteId, numeroMesa)
            ));
        } catch (Exception ex) {
            log.error(
                    "Error al crear preferencia de pago consolidado para restaurante {} mesa {}: {}",
                    restauranteId,
                    numeroMesa,
                    ex.getMessage(),
                    ex
            );
            return respuestaErrorPago(ex);
        }
    }

    @PostMapping("/mercadopago/webhook")
    public ResponseEntity<Void> webhook(
            @RequestParam Long restauranteId,
            @RequestParam(name = "data.id", required = false) String paymentId,
            @RequestParam(required = false) String id,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String topic,
            @RequestBody(required = false) Map<String, Object> body) {
        if ((type != null && !"payment".equalsIgnoreCase(type))
                || (topic != null && !"payment".equalsIgnoreCase(topic))) {
            return ResponseEntity.noContent().build();
        }
        String idPago = paymentId != null ? paymentId : id;
        if (idPago == null && body != null) {
            Object data = body.get("data");
            if (data instanceof Map<?, ?> dataMap) {
                Object idNotificacion = dataMap.get("id");
                if (idNotificacion != null) {
                    idPago = String.valueOf(idNotificacion);
                }
            }
        }
        if (idPago != null && idPago.matches("\\d+")) {
            mercadoPagoService.procesarWebhook(restauranteId, idPago);
        }
        return ResponseEntity.noContent().build();
    }

    private Long obtenerRestauranteId(Authentication authentication) {
        Usuario usuario = servicioLogin.findByUsername(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Usuario autenticado no encontrado."));
        if (usuario.getRestaurante() == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        return usuario.getRestaurante().getId();
    }

    private String normalizarFrontendUrl() {
        return frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }

    private ResponseEntity<Map<String, String>> respuestaErrorPago(Exception ex) {
        HttpStatusCode status = ex instanceof ResponseStatusException responseStatusException
                ? responseStatusException.getStatusCode()
                : HttpStatus.INTERNAL_SERVER_ERROR;
        String mensaje = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
        return ResponseEntity.status(status).body(Map.of(
                "error", "Error al procesar el pago",
                "mensaje", mensaje
        ));
    }
}
