package com.example.restaurante.dominio;

import com.example.restaurante.dto.CategoriaDTO;
import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioCategoria;
import com.example.restaurante.infraestructura.RepositorioProducto;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class ServicioCategoriaImpl implements ServicioCategoria {

    private final RepositorioCategoria repositorioCategoria;
    private final RepositorioProducto repositorioProducto;
    private final RepositorioRestaurante repositorioRestaurante;

    public ServicioCategoriaImpl(
            RepositorioCategoria repositorioCategoria,
            RepositorioProducto repositorioProducto,
            RepositorioRestaurante repositorioRestaurante) {
        this.repositorioCategoria = repositorioCategoria;
        this.repositorioProducto = repositorioProducto;
        this.repositorioRestaurante = repositorioRestaurante;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarPorRestaurante(Long restauranteId, boolean soloActivas) {
        if (soloActivas) {
            return repositorioCategoria.findByRestauranteIdAndActivaTrueOrderByOrdenAscNombreAsc(restauranteId);
        }
        return repositorioCategoria.findByRestauranteIdOrderByOrdenAscNombreAsc(restauranteId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarActivasPorSlug(String slug) {
        Restaurante restaurante = repositorioRestaurante.findBySlug(slug)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", 0L));
        return repositorioCategoria.findByRestauranteIdAndActivaTrueOrderByOrdenAscNombreAsc(restaurante.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public Categoria obtenerPorIdYRestaurante(Long id, Long restauranteId) {
        return repositorioCategoria.findByIdAndRestauranteId(id, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoria", id));
    }

    @Override
    public Categoria crear(CategoriaDTO dto, Restaurante restaurante) {
        String nombreLimpio = dto.getNombre().trim();
        if (repositorioCategoria.existsByNombreIgnoreCaseAndRestauranteId(nombreLimpio, restaurante.getId())) {
            throw new IllegalStateException("Ya existe una categoría con el nombre '" + nombreLimpio + "' en este restaurante.");
        }

        Categoria categoria = new Categoria();
        categoria.setNombre(nombreLimpio);
        categoria.setDescripcion(dto.getDescripcion() != null ? dto.getDescripcion().trim() : null);
        categoria.setOrden(dto.getOrden() != null ? dto.getOrden() : 0);
        categoria.setActiva(dto.getActiva() != null ? dto.getActiva() : true);
        categoria.setRestaurante(restaurante);

        return repositorioCategoria.save(categoria);
    }

    @Override
    public Categoria actualizar(Long id, CategoriaDTO dto, Long restauranteId) {
        Categoria categoria = obtenerPorIdYRestaurante(id, restauranteId);

        String nombreLimpio = dto.getNombre().trim();
        if (repositorioCategoria.existsByNombreIgnoreCaseAndRestauranteIdAndIdNot(nombreLimpio, restauranteId, id)) {
            throw new IllegalStateException("Ya existe otra categoría con el nombre '" + nombreLimpio + "' en este restaurante.");
        }

        categoria.setNombre(nombreLimpio);
        categoria.setDescripcion(dto.getDescripcion() != null ? dto.getDescripcion().trim() : null);
        if (dto.getOrden() != null) {
            categoria.setOrden(dto.getOrden());
        }
        if (dto.getActiva() != null) {
            categoria.setActiva(dto.getActiva());
        }

        return repositorioCategoria.save(categoria);
    }

    @Override
    public void eliminar(Long id, Long restauranteId) {
        Categoria categoria = obtenerPorIdYRestaurante(id, restauranteId);
        if (repositorioProducto.existsByCategoriaIdAndRestauranteId(id, restauranteId)) {
            throw new IllegalStateException("No se puede eliminar la categoría porque tiene productos asociados.");
        }
        repositorioCategoria.delete(categoria);
    }
}
