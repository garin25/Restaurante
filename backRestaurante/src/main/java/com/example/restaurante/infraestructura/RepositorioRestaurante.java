package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Restaurante;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RepositorioRestaurante extends JpaRepository<Restaurante, Long> {
    Optional<Restaurante> findBySlug(String slug);

    Optional<Restaurante> findByCodigoInvitacion(String codigo);

    Optional<Restaurante> findByCodigoInvitacionIgnoreCase(String codigo);
}
