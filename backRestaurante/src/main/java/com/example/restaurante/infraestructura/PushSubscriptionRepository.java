package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

    Optional<PushSubscription> findByEndpoint(String endpoint);

    List<PushSubscription> findByRestauranteIdAndRol(Long restauranteId, String rol);

    List<PushSubscription> findByRestauranteIdAndRolIn(Long restauranteId, Collection<String> roles);
    @Transactional
    long deleteByEndpoint(String endpoint);

    long deleteByEndpointAndUsuarioId(String endpoint, Long usuarioId);
}
