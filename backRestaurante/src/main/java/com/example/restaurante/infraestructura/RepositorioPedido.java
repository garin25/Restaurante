package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Pedido;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface RepositorioPedido extends JpaRepository<Pedido, Long> {
    Page<Pedido> findByRestauranteId(Long restauranteId, Pageable pageable);

    // Útil para buscar un pedido verificando que pertenezca al restaurante
    Optional<Pedido> findByIdAndRestauranteId(Long id, Long restauranteId);

    List<Pedido> findByRestauranteIdAndSesionMesaIdOrderByFechaDescIdDesc(Long restauranteId, String sesionMesaId);

    @Query(value = """
            SELECT CAST(p.fecha AS date) AS "fecha",
                   COALESCE(SUM(p.precio_final), 0) AS "total",
                   COUNT(*) AS "cantidadPedidos"
            FROM pedido p
            WHERE p.restaurante_id = :restauranteId
              AND p.fecha >= :desde
              AND p.fecha < :hasta
              AND (p.estado IS NULL OR p.estado <> 'CANCELADO')
            GROUP BY CAST(p.fecha AS date)
            ORDER BY CAST(p.fecha AS date)
            """, nativeQuery = true)
    List<VentaDiariaProjection> obtenerVentasPorDia(
            @Param("restauranteId") Long restauranteId,
            @Param("desde") LocalDateTime desde,
            @Param("hasta") LocalDateTime hasta);

    @Query(value = """
            SELECT pr.nombre AS "nombreProducto",
                   SUM(dp.cantidad) AS "cantidadVendida"
            FROM detalle_pedidos dp
            JOIN pedido p ON p.id = dp.pedido_id
            JOIN producto pr ON pr.id = dp.producto_id
            WHERE p.restaurante_id = :restauranteId
              AND (p.estado IS NULL OR p.estado <> 'CANCELADO')
            GROUP BY pr.id, pr.nombre
            ORDER BY SUM(dp.cantidad) DESC, pr.nombre ASC
            LIMIT 5
            """, nativeQuery = true)
    List<ProductoMasVendidoProjection> obtenerTopProductosMasVendidos(
            @Param("restauranteId") Long restauranteId);

    interface VentaDiariaProjection {
        LocalDate getFecha();

        Double getTotal();

        Long getCantidadPedidos();
    }

    interface ProductoMasVendidoProjection {
        String getNombreProducto();

        Long getCantidadVendida();
    }
}