package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Categoria;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RepositorioCategoria extends JpaRepository<Categoria, Long> {

    List<Categoria> findByRestauranteIdOrderByOrdenAscNombreAsc(Long restauranteId);

    List<Categoria> findByRestauranteIdAndActivaTrueOrderByOrdenAscNombreAsc(Long restauranteId);

    Optional<Categoria> findByIdAndRestauranteId(Long id, Long restauranteId);

    boolean existsByNombreIgnoreCaseAndRestauranteId(String nombre, Long restauranteId);

    boolean existsByNombreIgnoreCaseAndRestauranteIdAndIdNot(String nombre, Long restauranteId, Long id);
}
