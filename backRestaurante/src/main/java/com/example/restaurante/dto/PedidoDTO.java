package com.example.restaurante.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import lombok.Data;

import java.util.List;

@Data
public class PedidoDTO {
    @NotNull(message = "La lista de productoCantidad no puede ser nula")
    private List<SendPedidoDTO> productoCantidad;

    @Min(value = 1, message = "El número de mesa debe ser mayor a 0")
    private Integer numeroMesa;
}
