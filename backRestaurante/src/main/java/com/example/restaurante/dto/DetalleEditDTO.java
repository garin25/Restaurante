package com.example.restaurante.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class DetalleEditDTO {
    @Min(1)// Puede ser null si es un plato nuevo , pero si esta debe ser mayor o igual a1
    private Long id;
    @NotNull(message = "El id del producto es obligatorio")
    @Min(1)
    private Long idProducto;
    @NotNull(message = "La cantidad del producto es obligatoria")
    @Min(1)
    private Byte cantidad;
}