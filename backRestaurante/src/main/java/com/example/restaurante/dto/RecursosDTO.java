package com.example.restaurante.dto;

import com.example.restaurante.entidades.Categoria;
import lombok.Data;

import java.util.List;

@Data
public class RecursosDTO {
    private List<Categoria> categorias;
    private List<String> tiposIngrediente;
    private List<DtoIngrediente> ingredientes;
}
