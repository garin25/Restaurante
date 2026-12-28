package com.example.restaurante.dominio;

import com.example.restaurante.dto.CreateIngrediente;
import com.example.restaurante.dto.PersonalizacionRestauranteRequest;
import com.example.restaurante.dto.PlatoDTO;
import com.example.restaurante.dto.RecursosDTO;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface ServicioRestaurante {
    List<Producto> getPlatos(Long restauranteId);

    List<Producto> getPlatosPorSlug(String slug);

    Restaurante actualizarPersonalizacion(Long restauranteId, PersonalizacionRestauranteRequest request);

    Restaurante actualizarModoPago(Long restauranteId, boolean pagoAlPedir);

    @Transactional
    Pedido hacerPedido(
            List<DetallePedido> pedidoFront,
            Usuario usuario,
            Restaurante restaurante,
            Integer numeroMesa);

    void notificarNuevoPedido(Pedido pedido);

    double calcularPrecioFinal(List<DetallePedido> productos);

    Page<Pedido> obtenerTodosLosPedidos(Long restauranteId, Pageable pageable);

    List<Pedido> solicitarCuentaPorSesionMesa(Long restauranteId, String sesionMesaId);

    List<Pedido> solicitarCuentaPorNumeroMesa(Long restauranteId, Integer numeroMesa);

    List<Pedido> obtenerPedidosActivosPorMesa(Long restauranteId, Integer numeroMesa);

    Pedido cancelarPedido(Long id, Long restauranteId);

    Pedido cerrarPedido(Long id, Long restauranteId);

    List<Pedido> cerrarPedidosActivosPorMesa(Long restauranteId, Integer numeroMesa);

    Producto crearPlato(PlatoDTO plato, Restaurante restaurante);

    RecursosDTO getRecursos(Long restauranteId);

    RecursosDTO getRecursos(Long restauranteId, TipoIngrediente tipo, String busqueda);

    Ingrediente crearIngrediente(CreateIngrediente ingrediente, Restaurante restaurante);

    void reponerStockIngrediente(Long ingredienteId, Long cantidad, Long restauranteId);

    Optional<Producto> getProductoPorIdYRestaurante(Long id, Long restauranteId);

    Optional<Pedido> getPedidoPorIdYRestaurante(Long id, Long restauranteId);

    @Transactional
    void eliminarPedido(Long id, Long restauranteId);

    List<Ingrediente> encontrarIngredientesParaReponer(Long restauranteId);

    List<Producto> encontrarLos3ProductosMasVendidos(Long restauranteId);

    List<Producto> encontrarLos3ProductosMenosVendidos(Long restauranteId);
}
