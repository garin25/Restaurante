package com.example.restaurante.dto;

import com.example.restaurante.entidades.enums.RolNombre;

public record RegistroRequest(
        String username,
        String password,
        RolNombre rol // Ej: ROLE_CAMARERO
) {}