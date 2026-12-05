package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Pedido;

import java.util.Optional;

public interface ServicioCocinero {
    Optional<Pedido> getPedidoPorIdYRestaurante(Long pedidoId, Long restauranteId);
    Pedido colocarPedidoEnCocina(Long pedidoId, Long restauranteId);
}