package com.example.restaurante.dto;

import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.estado.EstadoPedido;

import java.time.LocalDateTime;
import java.util.List;

public record PedidoMesaActivaResponse(
        Long id,
        EstadoPedido estado,
        LocalDateTime fechaEnCocina,
        Integer minutosDemoraEstimada,
        Double precioFinal,
        boolean cuentaSolicitada,
        boolean pagado,
        List<Detalle> detalles
) {
    public static PedidoMesaActivaResponse desde(Pedido pedido) {
        return new PedidoMesaActivaResponse(
                pedido.getId(),
                pedido.getEstado(),
                pedido.getFechaEnCocina(),
                pedido.getMinutosDemoraEstimada(),
                pedido.getPrecioFinal(),
                pedido.isCuentaSolicitada(),
                pedido.isPagado(),
                pedido.getDetalles().stream()
                        .map(detalle -> new Detalle(
                                detalle.getId(),
                                detalle.getCantidad(),
                                detalle.getProducto().getNombre(),
                                detalle.getProducto().getPrecio(),
                                detalle.getSubtotal()
                        ))
                        .toList()
        );
    }

    public record Detalle(
            Long id,
            Byte cantidad,
            String nombreProducto,
            Double precioUnitario,
            Double subtotal
    ) {}
}
