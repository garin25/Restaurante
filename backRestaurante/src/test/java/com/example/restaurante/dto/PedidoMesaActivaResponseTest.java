package com.example.restaurante.dto;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.Producto;
import com.example.restaurante.entidades.estado.EstadoPedido;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PedidoMesaActivaResponseTest {

    @Test
    void desdeIncluyeDatosDeCuentaYPreciosDeLosDetalles() {
        Producto producto = new Producto();
        producto.setNombre("Pizza");
        producto.setPrecio(1200.0);

        DetallePedido detalle = new DetallePedido();
        detalle.setId(8L);
        detalle.setCantidad((byte) 2);
        detalle.setSubtotal(2400.0);
        detalle.setProducto(producto);

        Pedido pedido = new Pedido();
        pedido.setId(3L);
        pedido.setEstado(EstadoPedido.LISTO);
        LocalDateTime fechaEnCocina = LocalDateTime.of(2026, 12, 22, 21, 23);
        pedido.setFechaEnCocina(fechaEnCocina);
        pedido.setPrecioFinal(2400.0);
        pedido.setCuentaSolicitada(true);
        pedido.setPagado(true);
        pedido.setDetalles(List.of(detalle));

        PedidoMesaActivaResponse response = PedidoMesaActivaResponse.desde(pedido);

        assertEquals(2400.0, response.precioFinal());
        assertEquals(fechaEnCocina, response.fechaEnCocina());
        assertEquals(true, response.cuentaSolicitada());
        assertEquals(true, response.pagado());
        assertEquals(1200.0, response.detalles().get(0).precioUnitario());
        assertEquals(2400.0, response.detalles().get(0).subtotal());
    }
}
