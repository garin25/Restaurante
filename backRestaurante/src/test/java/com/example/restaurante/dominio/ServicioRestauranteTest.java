package com.example.restaurante.dominio;

import com.example.restaurante.dto.PersonalizacionRestauranteRequest;
import com.example.restaurante.dto.PlatoDTO;
import com.example.restaurante.dto.DtoIngrediente;
import com.example.restaurante.dto.RecursosDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.LocalDate;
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
    @Mock
    private PushNotificationService pushNotificationService;

    @InjectMocks
    private ServicioRestauranteImpl servicioRestaurante;

    @Test
    void actualizarPersonalizacion_normalizaCamposVaciosANull() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        when(repositorioRestaurante.findById(1L)).thenReturn(Optional.of(restaurante));
        when(repositorioRestaurante.save(restaurante)).thenReturn(restaurante);

        Restaurante actualizado = servicioRestaurante.actualizarPersonalizacion(
                1L,
                new PersonalizacionRestauranteRequest("  ", "#112233", null, " Playfair Display ")
        );

        assertNull(actualizado.getLogoUrl());
        assertEquals("#112233", actualizado.getColorPrimario());
        assertNull(actualizado.getColorSecundario());
        assertEquals("Playfair Display", actualizado.getTipografia());
        verify(repositorioRestaurante).save(restaurante);
    }

    @Test
    void actualizarModoPago_guardaPreferenciaEnRestaurante() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        when(repositorioRestaurante.findById(1L)).thenReturn(Optional.of(restaurante));
        when(repositorioRestaurante.save(restaurante)).thenReturn(restaurante);

        Restaurante actualizado = servicioRestaurante.actualizarModoPago(1L, true);

        assertTrue(actualizado.isPagoAlPedir());
        verify(repositorioRestaurante).save(restaurante);
    }

    @Test
    void getRecursos_filtraIngredientesPorTipoYTextoSimultaneamente() {
        DtoIngrediente carne = new DtoIngrediente(1L, "Nalga", TipoIngrediente.CARNE, 10, 2);
        DtoIngrediente verdura = new DtoIngrediente(2L, "Nalga", TipoIngrediente.VERDURA, 10, 2);
        DtoIngrediente otraCarne = new DtoIngrediente(3L, "Bife", TipoIngrediente.CARNE, 10, 2);
        when(repositorioIngrediente.obtenerIngredientesOptimizados(1L))
                .thenReturn(List.of(carne, verdura, otraCarne));
        when(repositorioCategoria.findByRestauranteIdAndActivaTrueOrderByOrdenAscNombreAsc(1L))
                .thenReturn(List.of());

        RecursosDTO recursos = servicioRestaurante.getRecursos(1L, TipoIngrediente.CARNE, "nal");

        assertEquals(List.of(carne), recursos.getIngredientes());
    }

    @Test
    void testHacerPedido_DelegaDescuentoEnServicioStockYAsignaRestaurante() {
        Restaurante rest = new Restaurante();
        rest.setId(1L);
        Usuario camarero = new Usuario();
        camarero.getRoles().add(RolNombre.ROLE_CAMARERO);

        Producto burger = new Producto();
        burger.setId(10L);
        burger.setNombre("Hamburguesa");
        burger.setPrecio(5000.0);

        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(burger);
        detalle.setCantidad((byte) 3);
        detalle.setSubtotal(15000.0);

        when(repositorioProducto.findByIdAndRestauranteId(10L, 1L)).thenReturn(Optional.of(burger));
        when(repositorioPedido.save(any(Pedido.class))).thenAnswer(invocation -> {
            Pedido pedidoGuardado = invocation.getArgument(0);
            pedidoGuardado.setId(21L);
            return pedidoGuardado;
        });

        Pedido resultado = servicioRestaurante.hacerPedido(List.of(detalle), camarero, rest, 4);

        assertNotNull(resultado);
        assertEquals(1L, resultado.getRestaurante().getId());
        assertEquals(4, resultado.getNumeroMesa());
        assertEquals(EstadoPedido.EN_COCINA, resultado.getEstado());
        assertNotNull(resultado.getFechaEnCocina());
        verify(servicioStock).descontarStock(List.of(detalle), 1L);
        verify(messagingTemplate).convertAndSend(eq("/topic/restaurante/1/pedidos"), any(Pedido.class));
        verify(pushNotificationService).enviarNotificacion(
                1L,
                List.of("ROLE_COCINERO"),
                "Nuevo pedido - Mesa #4",
                "3x Hamburguesa",
                "/pedidos"
        );
    }

    @Test
    void notificarNuevoPedido_notificaAlCamareroAlRecibirYACocinaAlEnviar() {
        Restaurante restaurante = new Restaurante();
        restaurante.setId(1L);
        Pedido pedidoPendiente = new Pedido();
        pedidoPendiente.setId(21L);
        pedidoPendiente.setRestaurante(restaurante);
        pedidoPendiente.setNumeroMesa(4);
        Producto producto = new Producto();
        producto.setNombre("Milanesa");
        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(producto);
        detalle.setCantidad((byte) 2);
        pedidoPendiente.setDetalles(List.of(detalle));

        servicioRestaurante.notificarNuevoPedido(pedidoPendiente);
        pedidoPendiente.setEstado(EstadoPedido.EN_COCINA);
        servicioRestaurante.notificarNuevoPedido(pedidoPendiente);

        verify(pushNotificationService).enviarNotificacion(
                1L,
                List.of("ROLE_CAMARERO"),
                "Nuevo pedido",
                "Mesa #4: nuevo pedido recibido.",
                "/pedidos"
        );
        verify(pushNotificationService).enviarNotificacion(
                1L,
                List.of("ROLE_COCINERO"),
                "Nuevo pedido - Mesa #4",
                "2x Milanesa",
                "/pedidos"
        );
        verifyNoMoreInteractions(pushNotificationService);
    }

    @Test
    void restauranteNuevoTienePagoConsolidadoComoModoPredeterminado() {
        assertFalse(new Restaurante().isPagoAlPedir());
    }

    @Test
    void obtenerPedidosActivosPorMesa_excluyePedidosCanceladosYCerrados() {
        Pedido pendiente = new Pedido();
        pendiente.setEstado(EstadoPedido.PENDIENTE);
        when(repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                eq(1L),
                eq(4),
                eq(List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO))
        )).thenReturn(List.of(pendiente));

        List<Pedido> pedidos = servicioRestaurante.obtenerPedidosActivosPorMesa(1L, 4);

        assertEquals(List.of(pendiente), pedidos);
        verify(repositorioPedido).findPedidosActivosPorRestauranteYNumeroMesa(
                1L,
                4,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        );
    }

    @Test
    void solicitarCuentaPorNumeroMesa_marcaTodosLosPedidosActivosYNotifica() {
        Pedido pendiente = new Pedido();
        pendiente.setId(11L);
        pendiente.setEstado(EstadoPedido.PENDIENTE);
        Pedido listo = new Pedido();
        listo.setId(12L);
        listo.setEstado(EstadoPedido.LISTO);
        Pedido yaSolicitado = new Pedido();
        yaSolicitado.setId(13L);
        yaSolicitado.setEstado(EstadoPedido.EN_COCINA);
        yaSolicitado.setCuentaSolicitada(true);
        List<Pedido> pedidosActivos = List.of(pendiente, listo, yaSolicitado);
        when(repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                1L,
                4,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        )).thenReturn(pedidosActivos);
        when(repositorioPedido.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));

        List<Pedido> resultado = servicioRestaurante.solicitarCuentaPorNumeroMesa(1L, 4);

        assertEquals(pedidosActivos, resultado);
        assertTrue(resultado.stream().allMatch(Pedido::isCuentaSolicitada));
        verify(repositorioPedido).saveAll(List.of(pendiente, listo));
        verify(messagingTemplate).convertAndSend("/topic/restaurante/1/pedidos", pendiente);
        verify(messagingTemplate).convertAndSend("/topic/restaurante/1/pedidos", listo);
        verify(pushNotificationService).enviarNotificacion(
                1L,
                List.of("ROLE_CAMARERO", "ROLE_ADMIN"),
                "Solicitud de cuenta",
                "La mesa #4 solicitó la cuenta.",
                "/pedidos"
        );
        verifyNoMoreInteractions(messagingTemplate);
    }

    @Test
    void cancelarPedido_pendienteDevuelveStockYNotificaCambio() {
        Pedido pedido = new Pedido();
        pedido.setId(5L);
        pedido.setEstado(EstadoPedido.PENDIENTE);
        pedido.setDetalles(List.of(new DetallePedido()));
        when(repositorioPedido.findByIdAndRestauranteId(5L, 1L)).thenReturn(Optional.of(pedido));
        when(repositorioPedido.save(pedido)).thenReturn(pedido);

        Pedido cancelado = servicioRestaurante.cancelarPedido(5L, 1L);

        assertEquals(EstadoPedido.CANCELADO, cancelado.getEstado());
        verify(servicioStock).devolverStock(pedido.getDetalles(), 1L);
        verify(messagingTemplate).convertAndSend(eq("/topic/restaurante/1/pedidos"), eq(pedido));
    }

    @Test
    void cerrarPedido_listoLiberaMesaYNotificaCambio() {
        Pedido pedido = new Pedido();
        pedido.setId(5L);
        pedido.setNumeroMesa(4);
        pedido.setEstado(EstadoPedido.LISTO);
        when(repositorioPedido.findByIdAndRestauranteId(5L, 1L)).thenReturn(Optional.of(pedido));
        when(repositorioPedido.save(pedido)).thenReturn(pedido);

        Pedido cerrado = servicioRestaurante.cerrarPedido(5L, 1L);

        assertEquals(EstadoPedido.CERRADO, cerrado.getEstado());
        assertEquals(4, cerrado.getNumeroMesa());
        verify(messagingTemplate).convertAndSend(eq("/topic/restaurante/1/pedidos"), eq(pedido));
    }

    @Test
    void cerrarPedidosActivosPorMesa_cierraYNotificaTodosLosPedidosActivos() {
        Pedido pendiente = new Pedido();
        pendiente.setId(21L);
        pendiente.setNumeroMesa(4);
        pendiente.setEstado(EstadoPedido.PENDIENTE);
        Pedido listo = new Pedido();
        listo.setId(22L);
        listo.setNumeroMesa(4);
        listo.setEstado(EstadoPedido.LISTO);
        listo.setCuentaSolicitada(true);
        List<Pedido> pedidosActivos = List.of(pendiente, listo);
        when(repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                1L,
                4,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        )).thenReturn(pedidosActivos);
        when(repositorioPedido.saveAll(pedidosActivos)).thenReturn(pedidosActivos);

        List<Pedido> cerrados = servicioRestaurante.cerrarPedidosActivosPorMesa(1L, 4);

        assertEquals(pedidosActivos, cerrados);
        assertTrue(cerrados.stream().allMatch(pedido -> pedido.getEstado() == EstadoPedido.CERRADO));
        assertTrue(cerrados.stream().noneMatch(Pedido::isCuentaSolicitada));
        verify(messagingTemplate).convertAndSend("/topic/restaurante/1/pedidos", pendiente);
        verify(messagingTemplate).convertAndSend("/topic/restaurante/1/pedidos", listo);
        verifyNoMoreInteractions(messagingTemplate);
    }

    @Test
    void getPlatos_devuelveSoloProductosConStockEnElRestaurante() {
        Producto disponible = new Producto();
        Producto agotado = new Producto();
        when(repositorioProducto.findByRestauranteIdAndActivoTrue(1L))
                .thenReturn(List.of(disponible, agotado));
        when(servicioStock.hayStockPara(any(), eq(1), eq(1L))).thenReturn(true, false);

        assertEquals(List.of(disponible), servicioRestaurante.getPlatos(1L));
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

    @Test
    void reponerStockIngrediente_incrementaStockConBloqueoDelRestaurante() {
        Ingrediente ingrediente = new Ingrediente();
        ingrediente.setId(4L);
        ingrediente.setStockActual(8L);
        when(repositorioIngrediente.findByIdAndRestauranteIdWithLock(4L, 1L))
                .thenReturn(Optional.of(ingrediente));

        servicioRestaurante.reponerStockIngrediente(4L, 5L, 1L);

        assertEquals(13L, ingrediente.getStockActual());
        verify(repositorioIngrediente).findByIdAndRestauranteIdWithLock(4L, 1L);
    }

    @Test
    void reponerStockIngrediente_noPermiteIngredienteDeOtroRestaurante() {
        when(repositorioIngrediente.findByIdAndRestauranteIdWithLock(4L, 1L))
                .thenReturn(Optional.empty());

        assertThrows(
                RecursoNoEncontradoException.class,
                () -> servicioRestaurante.reponerStockIngrediente(4L, 5L, 1L)
        );
    }

    @Test
    void obtenerMetricas_usaLocalDateDeLaProyeccion() {
        LocalDate hoy = LocalDate.now();
        RepositorioPedido.VentaDiariaProjection ventaHoy = mock(RepositorioPedido.VentaDiariaProjection.class);
        RepositorioPedido.ProductoMasVendidoProjection productoMasVendido =
                mock(RepositorioPedido.ProductoMasVendidoProjection.class);

        when(ventaHoy.getFecha()).thenReturn(hoy);
        when(ventaHoy.getTotal()).thenReturn(125.0);
        when(ventaHoy.getCantidadPedidos()).thenReturn(3L);
        when(repositorioPedido.obtenerVentasPorDia(eq(1L), any(), any())).thenReturn(List.of(ventaHoy));
        when(productoMasVendido.getNombreProducto()).thenReturn("Pizza");
        when(productoMasVendido.getCantidadVendida()).thenReturn(4L);
        when(repositorioPedido.obtenerTopProductosMasVendidos(1L)).thenReturn(List.of(productoMasVendido));

        ServicioRestauranteImpl.MetricasRestaurante metricas = servicioRestaurante.obtenerMetricas(1L);

        assertEquals(125.0, metricas.totalVendidoHoy());
        assertEquals(3L, metricas.cantidadPedidosHoy());
        assertEquals(hoy, metricas.ventasUltimos7Dias().get(6).fecha());
        assertEquals(0.0, metricas.ventasUltimos7Dias().get(0).total());
        assertEquals("Pizza", metricas.topProductos().get(0).nombreProducto());
    }
}
