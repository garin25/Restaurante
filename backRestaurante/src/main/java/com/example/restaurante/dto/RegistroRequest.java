package com.example.restaurante.dto;

import jakarta.validation.constraints.NotBlank;

public record RegistroRequest(
        @NotBlank(message = "El nombre de usuario es obligatorio")
        String username,
        @NotBlank(message = "La contraseña es obligatoria")
        String password,
        @NotBlank(message = "El modo de registro es obligatorio")
        String modoRegistro,
        String nombreRestaurante,
        String codigoInvitacion,
        String rol
) {}
