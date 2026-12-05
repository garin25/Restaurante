package com.example.restaurante.dominio;

import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Pedido;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface ServicioCamarero {
    Optional<Pedido> getPedidoPorIdYRestaurante(Long pedidoId, Long restauranteId);
    Pedido entregarPedido(Long pedidoId, Long restauranteId);
    @Transactional
    Pedido editarPedidoCompleto(Long pedidoId, PedidoEditDTO editDTO, Long restauranteId);
    void devolverStock(List<DetallePedido> detalles);
    void descontarStock(List<DetallePedido> detalles);
}
