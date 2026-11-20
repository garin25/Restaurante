package com.example.restaurante.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor // lo necesita spring para hacer la consulta si no explota al inicar
public class DtoIngrediente{
    private Long id;
    private String nombre;
}
