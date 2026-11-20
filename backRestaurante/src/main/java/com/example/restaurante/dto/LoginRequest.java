package com.example.restaurante.dto;

public record LoginRequest(
        String username,
        String password
) {}