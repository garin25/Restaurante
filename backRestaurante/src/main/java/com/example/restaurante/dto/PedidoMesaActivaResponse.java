package com.example.restaurante.dto;

import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.estado.EstadoPedido;

import java.util.List;

public record PedidoMesaActivaResponse(
        Long id,
        EstadoPedido estado,
        Integer minutosDemoraEstimada,
        List<Detalle> detalles
) {
    public static PedidoMesaActivaResponse desde(Pedido pedido) {
        return new PedidoMesaActivaResponse(
                pedido.getId(),
                pedido.getEstado(),
                pedido.getMinutosDemoraEstimada(),
                pedido.getDetalles().stream()
                        .map(detalle -> new Detalle(
                                detalle.getId(),
                                detalle.getCantidad(),
                                detalle.getProducto().getNombre()
                        ))
                        .toList()
        );
    }

    public record Detalle(Long id, Byte cantidad, String nombreProducto) {}
}
