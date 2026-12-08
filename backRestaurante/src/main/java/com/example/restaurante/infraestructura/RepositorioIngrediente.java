package com.example.restaurante.infraestructura;

import com.example.restaurante.dto.DtoIngrediente;
import com.example.restaurante.entidades.Ingrediente;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.Collection;

@Repository
public interface RepositorioIngrediente extends JpaRepository<Ingrediente, Long> {
    // Un restaurante puede tener "Harina" sin chocar con la "Harina" de otro local
    Optional<Ingrediente> findByNombreAndRestauranteId(String nombre, Long restauranteId);

    List<Ingrediente> findByRestauranteId(Long restauranteId);

    @Query("SELECT new com.example.restaurante.dto.DtoIngrediente(i.id, i.nombre, i.tipo, i.stockActual, i.stockMinimo) " +
            "FROM Ingrediente i " +
            "WHERE i.restaurante.id = :restauranteId")
    List<DtoIngrediente> obtenerIngredientesOptimizados(@Param("restauranteId") Long restauranteId);

    @Query("SELECT i FROM Ingrediente i " +
            "WHERE i.restaurante.id = :restauranteId AND i.stockActual <= i.stockMinimo")
    List<Ingrediente> encontrarIngredientesParaReponer(@Param("restauranteId") Long restauranteId);

    Optional<Ingrediente> findByIdAndRestauranteId(Long id, Long restauranteId);

    List<Ingrediente> findByIdInAndRestauranteId(Collection<Long> ids, Long restauranteId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Ingrediente i WHERE i.id = :id AND i.restaurante.id = :restauranteId")
    Optional<Ingrediente> findByIdAndRestauranteIdWithLock(
            @Param("id") Long id,
            @Param("restauranteId") Long restauranteId
    );
}
