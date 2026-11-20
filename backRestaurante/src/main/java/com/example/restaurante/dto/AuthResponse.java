package com.example.restaurante.dto;

public record AuthResponse(
        String token,
        String username,
        String rolPrincipal
) {}