package com.example.restaurante.dominio;

import com.example.restaurante.dto.PlatoDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.infraestructura.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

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
    private RepositorioCategoria repositorioCategoria;
    @Mock
    private ServicioStock servicioStock;
    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private ServicioRestauranteImpl servicioRestaurante;

    @Test
    void testHacerPedido_DelegaDescuentoEnServicioStockYAsignaRestaurante() {
        Restaurante rest = new Restaurante();
        rest.setId(1L);

        Producto burger = new Producto();
        burger.setId(10L);
        burger.setPrecio(5000.0);

        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(burger);
        detalle.setCantidad((byte) 3);
        detalle.setSubtotal(15000.0);

        when(repositorioProducto.findByIdAndRestauranteId(10L, 1L)).thenReturn(Optional.of(burger));
        when(repositorioPedido.save(any(Pedido.class))).thenAnswer(i -> i.getArguments()[0]);

        Pedido resultado = servicioRestaurante.hacerPedido(List.of(detalle), new Usuario(), rest);

        assertNotNull(resultado);
        assertEquals(1L, resultado.getRestaurante().getId());
        verify(servicioStock).descontarStock(List.of(detalle), 1L);
        verify(messagingTemplate).convertAndSend(eq("/topic/restaurante/1/pedidos"), any(Pedido.class));
    }

    @Test
    void testEliminarPedido_PendienteDevuelveStock() {
        Pedido pedido = new Pedido();
        pedido.setId(5L);
        pedido.setEstado(EstadoPedido.PENDIENTE);
        DetallePedido detalle = new DetallePedido();
        pedido.setDetalles(List.of(detalle));

        when(repositorioPedido.findByIdAndRestauranteId(5L, 1L)).thenReturn(Optional.of(pedido));

        servicioRestaurante.eliminarPedido(5L, 1L);

        verify(servicioStock).devolverStock(pedido.getDetalles(), 1L);
        verify(repositorioPedido).delete(pedido);
    }

    @Test
    void testCrearPlato_AsignaCategoriaDelMismoRestaurante() {
        Restaurante rest = new Restaurante();
        rest.setId(1L);

        Categoria cat = new Categoria();
        cat.setId(7L);
        cat.setNombre("Pizzas");
        cat.setRestaurante(rest);

        PlatoDTO dto = new PlatoDTO();
        dto.setNombre("Muzzarella");
        dto.setDescripcion("Pizza clásica");
        dto.setImagenUrl("https://res.cloudinary.com/demo/image/upload/pizza.jpg");
        dto.setPrecio(8000.0);
        dto.setTiempoDeCoccion(15.0);
        dto.setCategoriaId(7L);

        when(repositorioCategoria.findByIdAndRestauranteId(7L, 1L)).thenReturn(Optional.of(cat));
        when(repositorioProducto.save(any(Producto.class))).thenAnswer(i -> i.getArguments()[0]);

        Producto creado = servicioRestaurante.crearPlato(dto, rest);

        assertEquals("Muzzarella", creado.getNombre());
        assertEquals(cat, creado.getCategoria());
        assertEquals(rest, creado.getRestaurante());
    }
}
