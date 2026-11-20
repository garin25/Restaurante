package com.example.restaurante.dto;

import com.example.restaurante.entidades.enums.TipoPlato;
import lombok.Data;

import java.util.List;

@Data
public class RecursosDTO {
   private List<String> tiposPlato;
    private List<String> tiposIngrediente;
   private List<DtoIngrediente>ingredientes;
}

