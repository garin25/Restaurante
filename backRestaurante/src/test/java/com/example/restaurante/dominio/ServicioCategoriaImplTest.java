package com.example.restaurante.dominio;

import com.example.restaurante.dto.CategoriaDTO;
import com.example.restaurante.entidades.Categoria;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.infraestructura.RepositorioCategoria;
import com.example.restaurante.infraestructura.RepositorioProducto;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ServicioCategoriaImplTest {

    @Mock
    private RepositorioCategoria repositorioCategoria;
    @Mock
    private RepositorioProducto repositorioProducto;
    @Mock
    private RepositorioRestaurante repositorioRestaurante;

    @InjectMocks
    private ServicioCategoriaImpl servicioCategoria;

    @Test
    void crearCategoria_rechazaNombreDuplicadoEnMismoRestaurante() {
        Restaurante rest = new Restaurante();
        rest.setId(1L);

        CategoriaDTO dto = new CategoriaDTO();
        dto.setNombre("Bebidas");

        when(repositorioCategoria.existsByNombreIgnoreCaseAndRestauranteId("Bebidas", 1L))
                .thenReturn(true);

        assertThrows(IllegalStateException.class, () -> servicioCategoria.crear(dto, rest));
        verify(repositorioCategoria, never()).save(any());
    }

    @Test
    void eliminarCategoria_rechazaSiTieneProductosAsociados() {
        Categoria cat = new Categoria();
        cat.setId(3L);
        cat.setNombre("Pastas");

        when(repositorioCategoria.findByIdAndRestauranteId(3L, 1L)).thenReturn(Optional.of(cat));
        when(repositorioProducto.existsByCategoriaIdAndRestauranteId(3L, 1L)).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> servicioCategoria.eliminar(3L, 1L));
        verify(repositorioCategoria, never()).delete(any());
    }

    @Test
    void eliminarCategoria_eliminaSiNoTieneProductos() {
        Categoria cat = new Categoria();
        cat.setId(3L);
        cat.setNombre("Postres");

        when(repositorioCategoria.findByIdAndRestauranteId(3L, 1L)).thenReturn(Optional.of(cat));
        when(repositorioProducto.existsByCategoriaIdAndRestauranteId(3L, 1L)).thenReturn(false);

        servicioCategoria.eliminar(3L, 1L);

        verify(repositorioCategoria).delete(cat);
    }
}
