package com.example.restaurante.dto;

import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Producto;

import java.util.List;

public record CartaPublicaResponse(
        String nombreRestaurante,
        List<Categoria> categorias,
        List<Producto> productos
) {}
