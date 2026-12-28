package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.estado.EstadoPedido;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface RepositorioPedido extends JpaRepository<Pedido, Long> {
    @Query(
            value = """
                    SELECT DISTINCT p
                    FROM Pedido p
                    LEFT JOIN FETCH p.detalles d
                    LEFT JOIN FETCH d.producto
                    WHERE p.restaurante.id = :restauranteId
                    """,
            countQuery = """
                    SELECT COUNT(p)
                    FROM Pedido p
                    WHERE p.restaurante.id = :restauranteId
                    """)
    Page<Pedido> findByRestauranteId(@Param("restauranteId") Long restauranteId, Pageable pageable);

    @Query("""
            SELECT DISTINCT p
            FROM Pedido p
            LEFT JOIN FETCH p.detalles d
            LEFT JOIN FETCH d.producto
            WHERE p.id = :id AND p.restaurante.id = :restauranteId
            """)
    Optional<Pedido> findByIdAndRestauranteId(
            @Param("id") Long id,
            @Param("restauranteId") Long restauranteId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT DISTINCT p
            FROM Pedido p
            LEFT JOIN FETCH p.detalles d
            LEFT JOIN FETCH d.producto
            WHERE p.id = :id AND p.restaurante.id = :restauranteId
            """)
    Optional<Pedido> findByIdAndRestauranteIdWithLock(
            @Param("id") Long id,
            @Param("restauranteId") Long restauranteId);

    @Modifying
    @Transactional
    @Query("""
            UPDATE Pedido p
            SET p.pagado = true
            WHERE p.id = :id
              AND p.restaurante.id = :restauranteId
              AND p.pagado = false
            """)
    int marcarComoPagado(@Param("id") Long id, @Param("restauranteId") Long restauranteId);

    @Modifying
    @Transactional
    @Query("""
            UPDATE Pedido p
            SET p.pagado = true
            WHERE p.id IN :ids
              AND p.restaurante.id = :restauranteId
              AND p.pagado = false
            """)
    int marcarPedidosComoPagados(
            @Param("ids") List<Long> ids,
            @Param("restauranteId") Long restauranteId);

    @Query("""
            SELECT DISTINCT p
            FROM Pedido p
            LEFT JOIN FETCH p.detalles d
            LEFT JOIN FETCH d.producto
            WHERE p.restaurante.id = :restauranteId
              AND p.sesionMesaId = :sesionMesaId
            ORDER BY p.fecha DESC, p.id DESC
            """)
    List<Pedido> findByRestauranteIdAndSesionMesaIdOrderByFechaDescIdDesc(
            @Param("restauranteId") Long restauranteId,
            @Param("sesionMesaId") String sesionMesaId);

    @Query("""
            SELECT DISTINCT p
            FROM Pedido p
            LEFT JOIN FETCH p.detalles d
            LEFT JOIN FETCH d.producto
            WHERE p.restaurante.id = :restauranteId
              AND p.numeroMesa = :numeroMesa
              AND p.estado NOT IN :estadosTerminales
            ORDER BY p.fecha DESC, p.id DESC
            """)
    List<Pedido> findPedidosActivosPorRestauranteYNumeroMesa(
            @Param("restauranteId") Long restauranteId,
            @Param("numeroMesa") Integer numeroMesa,
            @Param("estadosTerminales") List<EstadoPedido> estadosTerminales);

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