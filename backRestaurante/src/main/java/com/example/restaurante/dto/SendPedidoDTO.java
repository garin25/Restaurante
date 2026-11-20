package com.example.restaurante.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class SendPedidoDTO {
    @NotNull(message = "El id es obligatorio")
    @Min(1)
    private Long idProducto;
    @NotNull(message = "La cantidad es obligatoria")
    @Min(1)
    private Byte cantidad;
}
