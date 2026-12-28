package com.example.restaurante.dto;

public record MiRestauranteResponse(
        Long id,
        String nombre,
        String slug,
        String codigoInvitacion,
        String logoUrl,
        String colorPrimario,
        String colorSecundario,
        String tipografia,
        boolean pagoAlPedir
) {}
