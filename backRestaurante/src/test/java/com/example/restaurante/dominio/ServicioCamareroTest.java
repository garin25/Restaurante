package com.example.restaurante.dominio;

import com.example.restaurante.dto.DetalleEditDTO;
import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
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
    private ServicioStock servicioStock;
    @Mock
    private ServicioRestaurante servicioRestaurante;
    @Mock
    private SimpMessagingTemplate messagingTemplate;
    @Mock
    private PushNotificationService pushNotificationService;

    @InjectMocks
    private ServicioCamareroImpl servicioCamarero;

    private final Long RESTAURANTE_ID = 1L;
    private Producto hamburguesa;
    private DetallePedido detalleExistente;
    private Pedido pedidoOriginal;

    @BeforeEach
    void setUp() {
        Ingrediente carne = new Ingrediente();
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
    void testEditarPedidoCompleto_DelegaStockYNotificaPorRestaurante() {
        when(repositorioPedido.findByIdAndRestauranteId(1L, RESTAURANTE_ID))
                .thenReturn(Optional.of(pedidoOriginal));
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

        Pedido pedidoResultado = servicioCamarero.editarPedidoCompleto(1L, frontEndDTO, RESTAURANTE_ID);

        assertNotNull(pedidoResultado);
        assertEquals(1, pedidoResultado.getDetalles().size());

        DetallePedido detalleActualizado = pedidoResultado.getDetalles().get(0);
        assertEquals((byte) 5, detalleActualizado.getCantidad());
        assertEquals(25000.0, detalleActualizado.getSubtotal());
        assertEquals(25000.0, pedidoResultado.getPrecioFinal());

        verify(servicioStock, times(1)).devolverStock(anyList(), eq(RESTAURANTE_ID));
        verify(servicioStock, times(1)).descontarStock(anyList(), eq(RESTAURANTE_ID));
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

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicioCamarero.editarPedidoCompleto(1L, frontEndDTO, otroRestauranteId));

        verify(servicioStock, never()).devolverStock(anyList(), anyLong());
        verify(repositorioPedido, never()).save(any());
        verify(messagingTemplate, never()).convertAndSend(anyString(), any(Object.class));
    }

    @Test
    void entregarPedido_alLlegarAListoNotificaCamareroYAdmin() {
        pedidoOriginal.setEstado(EstadoPedido.EN_COCINA);
        pedidoOriginal.setNumeroMesa(4);
        when(repositorioPedido.findByIdAndRestauranteId(1L, RESTAURANTE_ID))
                .thenReturn(Optional.of(pedidoOriginal));
        when(repositorioPedido.save(any(Pedido.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Pedido actualizado = servicioCamarero.entregarPedido(1L, RESTAURANTE_ID);

        assertEquals(EstadoPedido.LISTO, actualizado.getEstado());
        verify(pushNotificationService).enviarNotificacion(
                eq(RESTAURANTE_ID),
                eq(List.of("ROLE_CAMARERO", "ROLE_ADMIN")),
                eq("Pedido listo"),
                eq("Mesa #4 lista para entregar"),
                eq("/pedidos")
        );
    }
}
