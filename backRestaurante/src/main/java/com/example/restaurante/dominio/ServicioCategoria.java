package com.example.restaurante.dominio;

import com.example.restaurante.dto.CategoriaDTO;
import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Restaurante;

import java.util.List;

public interface ServicioCategoria {

    List<Categoria> listarPorRestaurante(Long restauranteId, boolean soloActivas);

    List<Categoria> listarActivasPorSlug(String slug);

    Categoria obtenerPorIdYRestaurante(Long id, Long restauranteId);

    Categoria crear(CategoriaDTO dto, Restaurante restaurante);

    Categoria actualizar(Long id, CategoriaDTO dto, Long restauranteId);

    void eliminar(Long id, Long restauranteId);
}
