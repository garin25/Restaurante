package com.example.restaurante.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class PedidoDTO {
    @NotNull(message = "La lista de productoCantidad no puede ser nula")
    private List<SendPedidoDTO> productoCantidad;
}
