package com.example.restaurante.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record ReponerStockIngredienteRequest(
        @NotNull(message = "La cantidad es obligatoria")
        @Min(value = 1, message = "La cantidad a reponer debe ser mayor a cero")
        Long cantidad) {
}
