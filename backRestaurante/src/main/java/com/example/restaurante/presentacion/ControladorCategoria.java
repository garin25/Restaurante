package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioCategoria;
import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dto.CategoriaDTO;
import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Usuario;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/rest")
public class ControladorCategoria {

    private final ServicioCategoria servicioCategoria;
    private final ServicioLoginImpl servicioLogin;

    public ControladorCategoria(ServicioCategoria servicioCategoria, ServicioLoginImpl servicioLogin) {
        this.servicioCategoria = servicioCategoria;
        this.servicioLogin = servicioLogin;
    }

    private Usuario getUsuarioAutenticado(Authentication authentication) {
        return servicioLogin.findByUsername(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
    }

    @GetMapping("/public/categorias/{slug}")
    public ResponseEntity<List<Categoria>> listarCategoriasPublicas(@PathVariable String slug) {
        return ResponseEntity.ok(servicioCategoria.listarActivasPorSlug(slug));
    }

    @GetMapping("/categorias")
    public ResponseEntity<List<Categoria>> listarCategorias(
            @RequestParam(defaultValue = "false") boolean soloActivas,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioCategoria.listarPorRestaurante(restauranteId, soloActivas));
    }

    @PostMapping("/categorias")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<Categoria> crearCategoria(
            @RequestBody @Valid CategoriaDTO dto,
            Authentication authentication) {
        Usuario usuario = getUsuarioAutenticado(authentication);
        Categoria creada = servicioCategoria.crear(dto, usuario.getRestaurante());
        return ResponseEntity.status(HttpStatus.CREATED).body(creada);
    }

    @PutMapping("/categorias/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<Categoria> actualizarCategoria(
            @PathVariable Long id,
            @RequestBody @Valid CategoriaDTO dto,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioCategoria.actualizar(id, dto, restauranteId));
    }

    @DeleteMapping("/categorias/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<Void> eliminarCategoria(
            @PathVariable Long id,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        servicioCategoria.eliminar(id, restauranteId);
        return ResponseEntity.noContent().build();
    }
}
