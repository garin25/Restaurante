package com.example.restaurante.dominio;

import com.example.restaurante.entidades.Pedido;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.RepositorioPedido;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ServicioCocineroImplTest {

    @Mock
    private RepositorioPedido repositorioPedido;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @Mock
    private ServicioRestaurante servicioRestaurante;

    @InjectMocks
    private ServicioCocineroImpl servicioCocinero;

    @Test
    void colocarPedidoEnCocina_registraHoraSiNoExiste() {
        Pedido pedido = new Pedido();
        pedido.setId(7L);
        pedido.setEstado(EstadoPedido.PENDIENTE);
        when(repositorioPedido.findByIdAndRestauranteId(7L, 2L)).thenReturn(Optional.of(pedido));
        when(repositorioPedido.save(pedido)).thenReturn(pedido);

        Pedido actualizado = servicioCocinero.colocarPedidoEnCocina(7L, 2L);

        assertEquals(EstadoPedido.EN_COCINA, actualizado.getEstado());
        assertNotNull(actualizado.getFechaEnCocina());
        verify(messagingTemplate).convertAndSend("/topic/restaurante/2/pedidos", pedido);
        verify(servicioRestaurante).notificarNuevoPedido(pedido);
    }

    @Test
    void colocarPedidoEnCocina_noSobrescribeHoraExistente() {
        LocalDateTime fechaOriginal = LocalDateTime.of(2026, 12, 22, 21, 23);
        Pedido pedido = new Pedido();
        pedido.setId(7L);
        pedido.setEstado(EstadoPedido.PENDIENTE);
        pedido.setFechaEnCocina(fechaOriginal);
        when(repositorioPedido.findByIdAndRestauranteId(7L, 2L)).thenReturn(Optional.of(pedido));
        when(repositorioPedido.save(pedido)).thenReturn(pedido);

        Pedido actualizado = servicioCocinero.colocarPedidoEnCocina(7L, 2L);

        assertEquals(fechaOriginal, actualizado.getFechaEnCocina());
    }
}
