package com.example.restaurante.dto;

public record MiRestauranteResponse(
        Long id,
        String nombre,
        String slug,
        String codigoInvitacion
) {}
