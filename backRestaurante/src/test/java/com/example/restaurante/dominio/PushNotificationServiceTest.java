package com.example.restaurante.dominio;

import com.example.restaurante.dto.PushSubscribeRequest;
import com.example.restaurante.entidades.PushSubscription;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.infraestructura.PushSubscriptionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.security.Security;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PushNotificationServiceTest {

    @Mock
    private PushSubscriptionRepository subscriptionRepository;

    private PushNotificationService pushNotificationService;

    @BeforeEach
    void setUp() {
        pushNotificationService = new PushNotificationService(
                subscriptionRepository,
                "",
                "",
                "mailto:admin@tuapp.com"
        );
    }

    @Test
    void suscribir_guardaLosDatosDelUsuarioAutenticado() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(12L);
        Usuario usuario = new Usuario();
        usuario.setId(34L);
        usuario.setRestaurante(restaurante);
        usuario.getRoles().add(RolNombre.ROLE_COCINERO);
        when(subscriptionRepository.findByEndpoint("https://push.example/subscription"))
                .thenReturn(Optional.empty());
        when(subscriptionRepository.save(any(PushSubscription.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        pushNotificationService.suscribir(
                usuario,
                new PushSubscribeRequest(
                        "https://push.example/subscription",
                        new PushSubscribeRequest.Keys("p256dh-key", "auth-key")
                )
        );

        verify(subscriptionRepository).save(org.mockito.ArgumentMatchers.argThat(subscription ->
                subscription.getUsuarioId().equals(34L)
                        && subscription.getRestauranteId().equals(12L)
                        && subscription.getRol().equals("ROLE_COCINERO")
                        && subscription.getP256dh().equals("p256dh-key")
                        && subscription.getAuth().equals("auth-key")
        ));
    }

    @Test
    void constructor_registraProveedorBouncyCastle() {
        assertNotNull(Security.getProvider(BouncyCastleProvider.PROVIDER_NAME));
    }

    @Test
    void suscribir_rechazaEndpointPertenecienteAOtroUsuario() {
        PushSubscription existente = new PushSubscription();
        existente.setUsuarioId(99L);
        when(subscriptionRepository.findByEndpoint("https://push.example/subscription"))
                .thenReturn(Optional.of(existente));
        Usuario usuario = new Usuario();
        usuario.setId(34L);
        Restaurante restaurante = new Restaurante();
        restaurante.setId(12L);
        usuario.setRestaurante(restaurante);
        usuario.getRoles().add(RolNombre.ROLE_CAMARERO);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> pushNotificationService.suscribir(
                        usuario,
                        new PushSubscribeRequest(
                                "https://push.example/subscription",
                                new PushSubscribeRequest.Keys("p256dh-key", "auth-key")
                        )
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(subscriptionRepository, never()).save(any(PushSubscription.class));
    }
}
