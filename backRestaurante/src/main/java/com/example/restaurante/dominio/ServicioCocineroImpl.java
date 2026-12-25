package com.example.restaurante.dominio;


import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioPedido;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
@Transactional
public class ServicioCocineroImpl implements ServicioCocinero {

    @Autowired
    private RepositorioPedido repositorioPedido;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;
    @Autowired
    private ServicioRestaurante servicioRestaurante;

    @Override
    public Optional<Pedido> getPedidoPorIdYRestaurante(Long pedidoId, Long restauranteId) {
        return repositorioPedido.findByIdAndRestauranteId(pedidoId, restauranteId);
    }

    @Override
    public Pedido colocarPedidoEnCocina(Long pedidoId, Long restauranteId) {
        Pedido pedido = getPedidoPorIdYRestaurante(pedidoId, restauranteId).orElseThrow(
                () -> new RecursoNoEncontradoException("Pedido", pedidoId)
        );
        if (!pedido.getEstado().equals(EstadoPedido.PENDIENTE)) {
            throw new IllegalStateException("Para colocar el pedido en cocina debe estar en estado PENDIENTE");
        }
        pedido.setEstado(EstadoPedido.EN_COCINA);
        if (pedido.getFechaEnCocina() == null) {
            pedido.setFechaEnCocina(LocalDateTime.now());
        }

        Pedido pedidoActualizado = repositorioPedido.save(pedido);
        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoActualizado
        );
        servicioRestaurante.notificarNuevoPedido(pedidoActualizado);
        return pedidoActualizado;
    }
}

