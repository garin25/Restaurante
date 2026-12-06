package com.example.restaurante.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class PlatoDTO {
    @NotBlank(message = "El nombre es obligatorio")
    private String nombre;
    @NotBlank(message = "La descripcion es obligatoria")
    private String descripcion;
    @NotBlank(message = "La imagen es obligatoria")
    private String imagenUrl;
    private List<IngredienteDTO> ingredientes;
    @NotNull(message = "El precio es obligatorio")
    @Min(1)
    private Double precio;
    private Double tiempoDeCoccion;
    @NotNull(message = "La categoría es obligatoria")
    private Long categoriaId;
}
