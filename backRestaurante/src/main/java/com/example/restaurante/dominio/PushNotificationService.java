package com.example.restaurante.dominio;

import com.example.restaurante.dto.PushSubscribeRequest;
import com.example.restaurante.entidades.PushSubscription;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.infraestructura.PushSubscriptionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.jose4j.lang.JoseException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;
import nl.martijndwars.webpush.Encoding;
import java.io.IOException;
import java.security.GeneralSecurityException;
import java.security.Security;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;

@Service
public class PushNotificationService {

    private static final Logger logger = LoggerFactory.getLogger(PushNotificationService.class);

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final PushSubscriptionRepository subscriptionRepository;
    private final String publicKey;
    private final String privateKey;
    private final String subject;

    public PushNotificationService(
            PushSubscriptionRepository subscriptionRepository,
            @Value("${vapid.public.key:}") String publicKey,
            @Value("${vapid.private.key:}") String privateKey,
            @Value("${vapid.subject:mailto:admin@tuapp.com}") String subject) {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }
        this.subscriptionRepository = subscriptionRepository;
        this.publicKey = publicKey;
        this.privateKey = privateKey;
        this.subject = subject;
    }

    public String getPublicKey() {
        if (!StringUtils.hasText(publicKey) || !StringUtils.hasText(privateKey)) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Las claves VAPID no están configuradas."
            );
        }
        return publicKey;
    }

    @Transactional
    public void suscribir(Usuario usuario, PushSubscribeRequest request) {
        if (usuario.getRestaurante() == null || usuario.getRoles() == null || usuario.getRoles().isEmpty()) {
            throw new IllegalStateException("El usuario no tiene un restaurante o rol asociado.");
        }

        String rol = usuario.getRoles().iterator().next().name();
        PushSubscription subscription = subscriptionRepository.findByEndpoint(request.endpoint())
                .orElseGet(PushSubscription::new);

        if (subscription.getUsuarioId() != null && !subscription.getUsuarioId().equals(usuario.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "El endpoint Push ya está asociado a otro usuario."
            );
        }

        subscription.setEndpoint(request.endpoint());
        subscription.setP256dh(request.keys().p256dh());
        subscription.setAuth(request.keys().auth());
        subscription.setRestauranteId(usuario.getRestaurante().getId());
        subscription.setUsuarioId(usuario.getId());
        subscription.setRol(rol);
        subscriptionRepository.save(subscription);
    }

    @Transactional
    public void desuscribir(String endpoint, Long usuarioId) {
        subscriptionRepository.deleteByEndpointAndUsuarioId(endpoint, usuarioId);
    }

    @Async
    public void enviarNotificacion(
            Long restauranteId,
            Collection<String> roles,
            String title,
            String body,
            String url) {
        if (!StringUtils.hasText(publicKey) || !StringUtils.hasText(privateKey)) {
            logger.warn("Notificación Push omitida: faltan las claves VAPID.");
            return;
        }

        List<PushSubscription> subscriptions =
                subscriptionRepository.findByRestauranteIdAndRolIn(restauranteId, roles);
                logger.info("Push disparado: restauranteId={}, roles={}, suscripciones={}", restauranteId, roles, subscriptions.size());
        if (subscriptions.isEmpty()) {
            return;
        }

        String payload;
        try {
            payload = objectMapper.writeValueAsString(Map.of(
                    "title", title,
                    "body", body,
                    "url", url
            ));
        } catch (JsonProcessingException exception) {
            logger.error("No se pudo serializar la notificación Push.", exception);
            return;
        }

        PushService pushService;
        try {
            pushService = new PushService(publicKey, privateKey, subject);
        } catch (GeneralSecurityException exception) {
            logger.error("No se pudo inicializar el servicio Push con las claves VAPID configuradas.", exception);
            return;
        }

        for (PushSubscription subscription : subscriptions) {
            enviar(pushService, subscription, payload);
        }
    }

    private void enviar(PushService pushService, PushSubscription subscription, String payload) {
        try {
            HttpResponse response = pushService.send(new Notification(
                    subscription.getEndpoint(),
                    subscription.getP256dh(),
                    subscription.getAuth(),
                    payload
            ), Encoding.AES128GCM);
            int statusCode = response.getStatusLine().getStatusCode();
            logger.info("Push enviado a suscripción {}: HTTP {}", subscription.getId(), statusCode);
            if (statusCode == HttpStatus.GONE.value() || statusCode == HttpStatus.NOT_FOUND.value()) {
                subscriptionRepository.deleteByEndpoint(subscription.getEndpoint());
            } else if (statusCode >= 400) {
                String responseBody = response.getEntity() != null
                        ? org.apache.http.util.EntityUtils.toString(response.getEntity())
                        : "";
                logger.warn(
                        "El proveedor Push rechazó la notificación (HTTP {}) para la suscripción {}: {}",
                        statusCode,
                        subscription.getId(),
                        responseBody
                );
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            logger.warn("Se interrumpió el envío de una notificación Push.", exception);
        } catch (IOException | GeneralSecurityException | JoseException | ExecutionException exception) {
            logger.warn(
                    "Falló el envío Push para la suscripción {}.",
                    subscription.getId(),
                    exception
            );
        }
    }
}
