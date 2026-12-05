package com.example.restaurante.dominio;

import com.example.restaurante.dto.DetalleEditDTO;
import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServicioCamareroTest {

    @Mock
    private RepositorioPedido repositorioPedido;
    @Mock
    private RepositorioIngrediente repositorioIngrediente;
    @Mock
    private ServicioRestauranteImpl servicioRestaurante;
    @Mock
    private SimpMessagingTemplate messagingTemplate; // Necesario para notificar al WebSocket

    @InjectMocks
    private ServicioCamareroImpl servicioCamarero;

    private final Long RESTAURANTE_ID = 1L;
    private Ingrediente carne;
    private Producto hamburguesa;
    private DetallePedido detalleExistente;
    private Pedido pedidoOriginal;

    @BeforeEach
    void setUp() {
        carne = new Ingrediente();
        carne.setId(1L);
        carne.setNombre("Carne");
        carne.setStockActual(10);

        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(1);

        hamburguesa = new Producto();
        hamburguesa.setId(100L);
        hamburguesa.setPrecio(5000.0);
        hamburguesa.setIngredientes(List.of(receta));

        detalleExistente = new DetallePedido();
        detalleExistente.setId(10L);
        detalleExistente.setProducto(hamburguesa);
        detalleExistente.setCantidad((byte) 2);

        pedidoOriginal = new Pedido();
        pedidoOriginal.setId(1L);
        pedidoOriginal.setDetalles(new ArrayList<>(List.of(detalleExistente)));
    }

    @Test
    void testDevolverStock_SumaCorrectamente() {
        when(repositorioIngrediente.findById(1L)).thenReturn(Optional.of(carne));

        servicioCamarero.devolverStock(List.of(detalleExistente));

        assertEquals(12, carne.getStockActual(), "El stock no se devolvió correctamente");
        verify(repositorioIngrediente, times(1)).save(carne);
    }

    @Test
    void testDescontarStock_RestaCorrectamente() {
        when(repositorioIngrediente.findById(1L)).thenReturn(Optional.of(carne));

        detalleExistente.setCantidad((byte) 3);
        servicioCamarero.descontarStock(List.of(detalleExistente));

        assertEquals(7, carne.getStockActual(), "El stock no se descontó correctamente");
        verify(repositorioIngrediente, times(1)).save(carne);
    }

    @Test
    void testEditarPedidoCompleto_QuedaIgualAlFrontend() {
        // Arrange con aislamiento por restauranteId
        when(repositorioPedido.findByIdAndRestauranteId(1L, RESTAURANTE_ID))
                .thenReturn(Optional.of(pedidoOriginal));
        when(repositorioIngrediente.findById(1L))
                .thenReturn(Optional.of(carne));
        when(servicioRestaurante.getProductoPorIdYRestaurante(100L, RESTAURANTE_ID))
                .thenReturn(Optional.of(hamburguesa));
        when(servicioRestaurante.calcularPrecioFinal(any()))
                .thenReturn(25000.0);
        when(repositorioPedido.save(any(Pedido.class)))
                .thenAnswer(i -> i.getArguments()[0]);

        DetalleEditDTO dtoModificado = new DetalleEditDTO();
        dtoModificado.setId(10L);
        dtoModificado.setIdProducto(100L);
        dtoModificado.setCantidad((byte) 5);

        PedidoEditDTO frontEndDTO = new PedidoEditDTO();
        frontEndDTO.setDetalles(List.of(dtoModificado));

        // Act
        Pedido pedidoResultado = servicioCamarero.editarPedidoCompleto(1L, frontEndDTO, RESTAURANTE_ID);

        // Assert
        assertNotNull(pedidoResultado);
        assertEquals(1, pedidoResultado.getDetalles().size());

        DetallePedido detalleActualizado = pedidoResultado.getDetalles().get(0);
        assertEquals((byte) 5, detalleActualizado.getCantidad());
        assertEquals(25000.0, detalleActualizado.getSubtotal());
        assertEquals(25000.0, pedidoResultado.getPrecioFinal());
        assertEquals(7, carne.getStockActual());

        // Verificamos que notificó al canal exclusivo de ese restaurante
        verify(messagingTemplate, times(1))
                .convertAndSend(eq("/topic/restaurante/1/pedidos"), any(Pedido.class));
    }

    @Test
    void testEditarPedido_FallaSiPerteneceAOtroRestaurante() {
        Long otroRestauranteId = 2L;
        when(repositorioPedido.findByIdAndRestauranteId(1L, otroRestauranteId))
                .thenReturn(Optional.empty());

        PedidoEditDTO frontEndDTO = new PedidoEditDTO();
        frontEndDTO.setDetalles(List.of());

        assertThrows(RecursoNoEncontradoException.class, () -> {
            servicioCamarero.editarPedidoCompleto(1L, frontEndDTO, otroRestauranteId);
        });

        verify(repositorioPedido, never()).save(any());
        verify(messagingTemplate, never()).convertAndSend(anyString(), any(Object.class));
    }


}