package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Producto;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RepositorioProducto extends JpaRepository<Producto, Long> {

    List<Producto> findByRestauranteId(Long restauranteId);

    Optional<Producto> findByIdAndRestauranteId(Long id, Long restauranteId);

    boolean existsByCategoriaIdAndRestauranteId(Long categoriaId, Long restauranteId);

    @Query("SELECT p " +
            "FROM DetallePedido dp JOIN dp.producto p " +
            "WHERE p.restaurante.id = :restauranteId " +
            "GROUP BY p " +
            "ORDER BY SUM(dp.cantidad) DESC")
    List<Producto> encontrarProductosMasVendidos(@Param("restauranteId") Long restauranteId, Pageable pageable);

    @Query("SELECT p " +
            "FROM DetallePedido dp JOIN dp.producto p " +
            "WHERE p.restaurante.id = :restauranteId " +
            "GROUP BY p " +
            "ORDER BY SUM(dp.cantidad) ASC")
    List<Producto> encontrarProductosMenosVendidos(@Param("restauranteId") Long restauranteId, Pageable pageable);
}
