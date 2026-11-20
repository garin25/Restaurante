package com.example.restaurante.dominio;

import com.example.restaurante.dto.CreateIngrediente;
import com.example.restaurante.dto.PlatoDTO;
import com.example.restaurante.dto.RecursosDTO;
import com.example.restaurante.entidades.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface ServicioRestaurante {
    List<Producto> getPlatos();

    @Transactional
    Pedido hacerPedido(List<DetallePedido> pedidoFront, Usuario usuario);

    double calcularPrecioFinal(List<DetallePedido> productos);

    boolean hayStockPara(List<ProductoIngrediente> ingredientes);

    void descontarStock(List<ProductoIngrediente> ingredientes);

    Page<Pedido> obtenerTodosLosPedidos(Pageable pageable);

    Producto crearPlato(PlatoDTO plato);

    RecursosDTO getRecursos();

    Ingrediente crearIngrediente(CreateIngrediente ingrediente);

    Optional<Producto> getProductoPorId(Long id);

    Optional<Pedido> getPedidoPorId(Long id);

    @Transactional
    void eliminarPedido(Long id);

    List<Ingrediente> encontrarIngredientesParaReponer();

    List<Producto> encontrarLos3ProductosMasVendidos();

    List<Producto> encontrarLos3ProductosMenosVendidos();
}
