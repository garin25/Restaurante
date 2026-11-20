package com.example.restaurante.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class PedidoEditDTO {
    @NotNull(message = "La lista de detalles no puede ser nula")
    private List<DetalleEditDTO> detalles;
}
