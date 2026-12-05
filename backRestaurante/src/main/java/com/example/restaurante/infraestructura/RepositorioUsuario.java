package com.example.restaurante.infraestructura;

import com.example.restaurante.entidades.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RepositorioUsuario extends JpaRepository<Usuario, Long> {
    Optional<Usuario> findByUsername(String username);

    // Útil cuando el Admin/Gerente quiera listar solo los camareros y cocineros de su propio local
    List<Usuario> findByRestauranteId(Long restauranteId);
}
