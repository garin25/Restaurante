package com.example.restaurante.dominio;

import com.example.restaurante.entidades.*;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioProducto;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
@ExtendWith(MockitoExtension.class)
class ServicioRestauranteTest {

    @Mock
    private RepositorioIngrediente repositorioIngrediente;
    @Mock
    private RepositorioProducto repositorioProducto;
    @Mock
    private RepositorioPedido repositorioPedido;
    @Mock
    private RepositorioRestaurante repositorioRestaurante;
    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private ServicioRestauranteImpl servicioRestaurante;

    @Test
    void testHacerPedido_MultiplicaStockPorCantidadYAsignaRestaurante() {
        // Arrange
        Restaurante rest = new Restaurante();
        rest.setId(1L);

        Ingrediente carne = new Ingrediente();
        carne.setId(1L);
        carne.setStockActual(10);

        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(2);

        Producto burger = new Producto();
        burger.setId(10L);
        burger.setPrecio(5000.0);
        burger.setIngredientes(List.of(receta));

        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(burger);
        detalle.setCantidad((byte) 3);
        detalle.setSubtotal(15000.0);

        when(repositorioProducto.findByIdAndRestauranteId(10L, 1L)).thenReturn(Optional.of(burger));
        when(repositorioPedido.save(any(Pedido.class))).thenAnswer(i -> i.getArguments()[0]);

        // Act
        Pedido resultado = servicioRestaurante.hacerPedido(List.of(detalle), new Usuario(), rest);

        // Assert
        assertNotNull(resultado);
        assertEquals(1L, resultado.getRestaurante().getId());
        assertEquals(4, carne.getStockActual());
        verify(messagingTemplate).convertAndSend(eq("/topic/restaurante/1/pedidos"), any(Pedido.class));
    }
}