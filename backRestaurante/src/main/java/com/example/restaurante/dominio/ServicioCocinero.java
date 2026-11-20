package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Pedido;

import java.util.Optional;

public interface ServicioCocinero {
    Optional<Pedido> getPedidoPorId(Long pedidoId);
    Pedido colocarPedidoEnCocina(Long pedidoId);
}
