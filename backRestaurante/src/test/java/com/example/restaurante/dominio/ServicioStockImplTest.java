package com.example.restaurante.dominio;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.Ingrediente;
import com.example.restaurante.entidades.Producto;
import com.example.restaurante.entidades.ProductoIngrediente;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.excepciones.StockInsuficienteException;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServicioStockImplTest {

    @Mock
    private RepositorioIngrediente repositorioIngrediente;

    @InjectMocks
    private ServicioStockImpl servicioStock;

    private final Long RESTAURANTE_ID = 1L;
    private Ingrediente queso;
    private Ingrediente carne;

    @BeforeEach
    void setUp() {
        queso = new Ingrediente();
        queso.setId(1L);
        queso.setNombre("Queso");
        queso.setStockActual(3);

        carne = new Ingrediente();
        carne.setId(2L);
        carne.setNombre("Carne");
        carne.setStockActual(10);
    }

    @Test
    void descontarStock_acumulaMismoIngredienteEntreVariosPlatos() {
        ProductoIngrediente recetaPizza = new ProductoIngrediente();
        recetaPizza.setIngrediente(queso);
        recetaPizza.setCantidad(2);

        Producto pizza = new Producto();
        pizza.setId(10L);
        pizza.setIngredientes(List.of(recetaPizza));

        ProductoIngrediente recetaEmpanada = new ProductoIngrediente();
        recetaEmpanada.setIngrediente(queso);
        recetaEmpanada.setCantidad(2);

        Producto empanada = new Producto();
        empanada.setId(11L);
        empanada.setIngredientes(List.of(recetaEmpanada));

        DetallePedido d1 = new DetallePedido();
        d1.setProducto(pizza);
        d1.setCantidad((byte) 1);

        DetallePedido d2 = new DetallePedido();
        d2.setProducto(empanada);
        d2.setCantidad((byte) 1);

        when(repositorioIngrediente.findByIdAndRestauranteIdWithLock(1L, RESTAURANTE_ID))
                .thenReturn(Optional.of(queso));

        // Individualmente (2 <= 3) alcanzaría, pero sumados (4 > 3) debe fallar sin descontar
        assertThrows(StockInsuficienteException.class,
                () -> servicioStock.descontarStock(List.of(d1, d2), RESTAURANTE_ID));

        assertEquals(3, queso.getStockActual());
        verify(repositorioIngrediente, never()).save(any());
    }

    @Test
    void descontarYDevolverStock_actualizaCorrectamenteConLockYTeniendoRestaurante() {
        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(2);

        Producto burger = new Producto();
        burger.setId(20L);
        burger.setIngredientes(List.of(receta));

        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(burger);
        detalle.setCantidad((byte) 3);

        when(repositorioIngrediente.findByIdAndRestauranteIdWithLock(2L, RESTAURANTE_ID))
                .thenReturn(Optional.of(carne));

        servicioStock.descontarStock(List.of(detalle), RESTAURANTE_ID);
        assertEquals(4, carne.getStockActual());

        servicioStock.devolverStock(List.of(detalle), RESTAURANTE_ID);
        assertEquals(10, carne.getStockActual());

        verify(repositorioIngrediente, times(2)).save(carne);
    }

    @Test
    void descontarStock_fallaSiIngredientePerteneceAOtroRestaurante() {
        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(1);

        Producto burger = new Producto();
        burger.setIngredientes(List.of(receta));

        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(burger);
        detalle.setCantidad((byte) 1);

        when(repositorioIngrediente.findByIdAndRestauranteIdWithLock(2L, 99L))
                .thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicioStock.descontarStock(List.of(detalle), 99L));
    }

    @Test
    void hayStockPara_consultaStockActualDelRestauranteParaIngredientesDeLaReceta() {
        Ingrediente bebida = new Ingrediente();
        bebida.setId(3L);
        bebida.setTipo(TipoIngrediente.BEBIDA);
        bebida.setStockActual(2);

        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(bebida);
        receta.setCantidad(2);

        when(repositorioIngrediente.findByIdInAndRestauranteId(List.of(3L), RESTAURANTE_ID))
                .thenReturn(List.of(bebida));

        assertTrue(servicioStock.hayStockPara(List.of(receta), 1, RESTAURANTE_ID));

        bebida.setStockActual(1);
        assertFalse(servicioStock.hayStockPara(List.of(receta), 1, RESTAURANTE_ID));
    }

    @Test
    void hayStockPara_noConsideraIngredientesDeOtroRestaurante() {
        ProductoIngrediente receta = new ProductoIngrediente();
        receta.setIngrediente(carne);
        receta.setCantidad(1);

        when(repositorioIngrediente.findByIdInAndRestauranteId(List.of(2L), RESTAURANTE_ID))
                .thenReturn(List.of());

        assertFalse(servicioStock.hayStockPara(List.of(receta), 1, RESTAURANTE_ID));
    }
}
