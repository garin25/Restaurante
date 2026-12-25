package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.PushNotificationService;
import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dto.PushSubscribeRequest;
import com.example.restaurante.dto.PushUnsubscribeRequest;
import com.example.restaurante.entidades.Usuario;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/rest/push")
public class ControladorPush {

    private final PushNotificationService pushNotificationService;
    private final ServicioLoginImpl servicioLogin;

    public ControladorPush(PushNotificationService pushNotificationService, ServicioLoginImpl servicioLogin) {
        this.pushNotificationService = pushNotificationService;
        this.servicioLogin = servicioLogin;
    }

    @GetMapping("/public-key")
    public ResponseEntity<Map<String, String>> obtenerClavePublica() {
        return ResponseEntity.ok(Map.of("publicKey", pushNotificationService.getPublicKey()));
    }

    @PostMapping("/subscribe")
    public ResponseEntity<Void> suscribir(
            @RequestBody @Valid PushSubscribeRequest request,
            Authentication authentication) {
        Usuario usuario = obtenerUsuario(authentication);
        pushNotificationService.suscribir(usuario, request);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/unsubscribe")
    public ResponseEntity<Void> desuscribir(
            @RequestBody @Valid PushUnsubscribeRequest request,
            Authentication authentication) {
        Usuario usuario = obtenerUsuario(authentication);
        pushNotificationService.desuscribir(request.endpoint(), usuario.getId());
        return ResponseEntity.noContent().build();
    }

    private Usuario obtenerUsuario(Authentication authentication) {
        return servicioLogin.findByUsername(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Usuario autenticado no encontrado."));
    }
}
