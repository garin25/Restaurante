package com.example.restaurante.dominio;


import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioPedido;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@Transactional
public class ServicioCocineroImpl implements ServicioCocinero {

    @Autowired
    private RepositorioPedido repositorioPedido;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;

   

    public Optional<Pedido> getPedidoPorId(Long pedidoId) {return repositorioPedido.findById(pedidoId);}

    public  Pedido colocarPedidoEnCocina(Long pedidoId) {
        Pedido pedido = getPedidoPorId(pedidoId).orElseThrow(
                () -> new RecursoNoEncontradoException("Pedido", pedidoId)
        );
        if(!pedido.getEstado().equals(EstadoPedido.PENDIENTE)){
            throw new IllegalStateException("Para colocar el pedido en cocina debe estar en estado PENDIENTE");
        }
        pedido.setEstado(EstadoPedido.EN_COCINA);

        Pedido pedidoActualizado = repositorioPedido.save(pedido);
        messagingTemplate.convertAndSend("/topic/pedidos", pedidoActualizado);
        return pedidoActualizado;
    }
}

