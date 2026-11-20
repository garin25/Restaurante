package com.example.restaurante.dominio;

import com.example.restaurante.entidades.*;
import com.example.restaurante.dto.*;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServicioCamareroTest {

    @Mock
    private RepositorioPedido repositorioPedido;
    @Mock
    private RepositorioIngrediente repositorioIngrediente;
    @Mock
    private ServicioRestauranteImpl servicioRestaurante; // Para mockear buscar productos y precios

    @InjectMocks
    private ServicioCamareroImpl servicioCamarero; // El servicio que estamos poniendo a prueba

    // Variables globales para los tests
    private Ingrediente carne;
    private Producto hamburguesa;
    private DetallePedido detalleExistente;
    private Pedido pedidoOriginal;

    @BeforeEach
    void setUp() {
        // PREPARACIÓN (Arrange) común para todos los tests

        // 1. Creamos un ingrediente con 10 en stock
        carne = new Ingrediente();
        carne.setId(1L);
        carne.setNombre("Carne");
        carne.setStockActual(10);

        // 2. Creamos la receta (1 carne por plato)
        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(1);

        // 3. Creamos el producto
        hamburguesa = new Producto();
        hamburguesa.setId(100L);
        hamburguesa.setPrecio(5000.0);
        hamburguesa.setIngredientes(List.of(receta));

        // 4. Creamos un detalle existente (El cliente había pedido 2 hamburguesas)
        detalleExistente = new DetallePedido();
        detalleExistente.setId(10L); // Tiene ID porque ya estaba en la BBDD
        detalleExistente.setProducto(hamburguesa);
        detalleExistente.setCantidad((byte) 2);

        // 5. Creamos el pedido original
        pedidoOriginal = new Pedido();
        pedidoOriginal.setId(1L);
        // Usamos ArrayList para que sea mutable y se pueda editar
        pedidoOriginal.setDetalles(new ArrayList<>(List.of(detalleExistente)));
    }

    @Test
    void testDevolverStock_SumaCorrectamente() {
        // Arrange (Preparar)
        // Simulamos que la BBDD encuentra la carne cuando el servicio la busca
        when(repositorioIngrediente.findById(1L)).thenReturn(Optional.of(carne));

        // Act (Actuar)
        // Le mandamos a devolver el stock de las 2 hamburguesas (2 carnes)
        servicioCamarero.devolverStock(List.of(detalleExistente));

        // Assert (Comprobar)
        // Tenía 10, le devolvemos 2, debe quedar en 12.
        assertEquals(12, carne.getStockActual(), "El stock no se devolvió correctamente");

        // Verificamos que se haya llamado al save() del repositorio 1 vez
        verify(repositorioIngrediente, times(1)).save(carne);
    }

    @Test
    void testDescontarStock_RestaCorrectamente() {
        // Arrange (Preparar)
        when(repositorioIngrediente.findById(1L)).thenReturn(Optional.of(carne));

        // Act (Actuar)
        // Simulamos que pidieron 3 hamburguesas nuevas
        detalleExistente.setCantidad((byte) 3);
        servicioCamarero.descontarStock(List.of(detalleExistente));

        // Assert (Comprobar)
        // Tenía 10, le descontamos 3, debe quedar en 7.
        assertEquals(7, carne.getStockActual(), "El stock no se descontó correctamente");
        verify(repositorioIngrediente, times(1)).save(carne);
    }

    @Test
    void testEditarPedidoCompleto_QuedaIgualAlFrontend() {
        // Arrange (Preparar)
        when(repositorioPedido.findById(1L)).thenReturn(Optional.of(pedidoOriginal));
        when(repositorioIngrediente.findById(1L)).thenReturn(Optional.of(carne));
        when(servicioRestaurante.getProductoPorId(100L)).thenReturn(Optional.of(hamburguesa));

        // Hacemos que el save() devuelva exactamente lo que le pasamos para poder comprobarlo
        when(repositorioPedido.save(any(Pedido.class))).thenAnswer(i -> i.getArguments()[0]);

        // SIMULAMOS EL FRONTEND:
        // El usuario dejó la Hamburguesa, pero le cambió la cantidad de 2 a 5.
        DetalleEditDTO dtoModificado = new DetalleEditDTO();
        dtoModificado.setId(10L); // Mismo ID, significa que es una actualización
        dtoModificado.setIdProducto(100L);
        dtoModificado.setCantidad((byte) 5);

        PedidoEditDTO frontEndDTO = new PedidoEditDTO();
        frontEndDTO.setDetalles(List.of(dtoModificado)); // Lista enviada por el front

        // Act (Actuar)
        Pedido pedidoResultado = servicioCamarero.editarPedidoCompleto(1L, frontEndDTO);

        // Assert (Comprobar el Estado del Pedido)
        assertNotNull(pedidoResultado);
        assertEquals(1, pedidoResultado.getDetalles().size(), "Debería haber solo 1 detalle");

        // Comprobamos que el detalle se actualizó a la cantidad que mandó el front
        DetallePedido detalleActualizado = pedidoResultado.getDetalles().get(0);
        assertEquals((byte) 5, detalleActualizado.getCantidad(), "La cantidad no se actualizó");
        assertEquals(25000.0, detalleActualizado.getSubtotal(), "El subtotal no se recalculó (5 * 5000)");

        // Comprobar la matemática del STOCK (La magia completa)
        // 1. Empezó con 10 en stock.
        // 2. El método devolverStock() primero devolvió las 2 originales -> Quedó en 12.
        // 3. El método descontarStock() luego descontó las 5 nuevas -> Quedó en 7.
        assertEquals(7, carne.getStockActual(), "El balance final de stock es incorrecto");
    }
}