package com.example.restaurante.infraestructura;

import com.example.restaurante.dto.DtoIngrediente;
import com.example.restaurante.entidades.Ingrediente;
import com.example.restaurante.entidades.Producto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RepositorioIngrediente  extends JpaRepository<Ingrediente,Long> {
    Ingrediente findByNombre(String nombre);

    @Query("SELECT new com.example.restaurante.dto.DtoIngrediente(i.id, i.nombre) FROM Ingrediente i")
    List<DtoIngrediente> obtenerIngredientesOptimizados();

    // "Tráeme todos los ingredientes donde su stock actual sea menor o igual a su stock mínimo"
    @Query("SELECT i FROM Ingrediente i WHERE i.stockActual <= i.stockMinimo")
    List<Ingrediente> encontrarIngredientesParaReponer();


}
