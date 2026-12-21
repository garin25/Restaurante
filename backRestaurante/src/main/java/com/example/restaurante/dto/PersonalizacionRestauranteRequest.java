package com.example.restaurante.dto;

public record PersonalizacionRestauranteRequest(
        String logoUrl,
        String colorPrimario,
        String colorSecundario,
        String tipografia
) {}
