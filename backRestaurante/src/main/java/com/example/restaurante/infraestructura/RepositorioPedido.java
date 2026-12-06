package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Pedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface RepositorioPedido extends JpaRepository<Pedido, Long> {
    Page<Pedido> findByRestauranteId(Long restauranteId, Pageable pageable);

    // Útil para buscar un pedido verificando que pertenezca al restaurante
    Optional<Pedido> findByIdAndRestauranteId(Long id, Long restauranteId);

    List<Pedido> findByRestauranteIdAndSesionMesaIdOrderByFechaDescIdDesc(Long restauranteId, String sesionMesaId);
}