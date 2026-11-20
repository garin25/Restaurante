package com.example.restaurante.dominio;

import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Pedido;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface ServicioCamarero {

    Optional<Pedido> getPedidoPorId(Long pedidoId);

    Pedido entregarPedido(Long pedidoId);

    @Transactional
    Pedido editarPedidoCompleto(Long pedidoId, PedidoEditDTO editDTO);

    void devolverStock(List<DetallePedido> detalles);

    void descontarStock(List<DetallePedido> detalles);
}
