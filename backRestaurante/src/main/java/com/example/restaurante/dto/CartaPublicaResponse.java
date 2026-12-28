package com.example.restaurante.dto;

import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Producto;

import java.util.List;

public record CartaPublicaResponse(
        String nombreRestaurante,
        String logoUrl,
        String colorPrimario,
        String colorSecundario,
        String tipografia,
        boolean pagoAlPedir,
        List<Categoria> categorias,
        List<Producto> productos
) {}
