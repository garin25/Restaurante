package com.example.restaurante.dominio;

import com.example.restaurante.entidades.DetallePedido;
import com.example.restaurante.entidades.ProductoIngrediente;

import java.util.List;

public interface ServicioStock {

    boolean hayStockPara(List<ProductoIngrediente> ingredientes, int cantidadPlatos, Long restauranteId);

    void descontarStock(List<DetallePedido> detalles, Long restauranteId);

    void devolverStock(List<DetallePedido> detalles, Long restauranteId);
}
