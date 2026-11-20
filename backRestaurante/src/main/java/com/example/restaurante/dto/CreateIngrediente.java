package com.example.restaurante.dto;

import com.example.restaurante.entidades.enums.TipoIngrediente;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class CreateIngrediente {
    @NotBlank(message = "El nombre es obligatorio")
    private String nombre;
    @NotNull(message = "El stock es obligatorio")
    @Min(0)//mayor o igual a 0 (pongo 0 en vez de 1 porque podria ser 0.3 por ej)
    private Long stockActual;
    @Min(0)
    private Long stockMinimo;
    @NotNull(message = "El tipo es obligatorio")
    private TipoIngrediente tipo;
}
