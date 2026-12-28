package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dominio.ServicioRestauranteImpl;
import com.example.restaurante.dto.*;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/rest")
public class ControladorRestaurante {

    @Autowired
    private ServicioRestauranteImpl servicioRestaurante;
    @Autowired
    private ServicioLoginImpl servicioLogin;

    // Método auxiliar para no repetir código y obtener siempre el restaurante real del token
    private Usuario getUsuarioAutenticado(Authentication authentication) {
        String username = authentication.getName();
        return servicioLogin.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
    }

    // --- ENDPOINT PÚBLICO (Para clientes sin login mediante QR) ---
    @GetMapping("/public/menu/{slug}")
    public ResponseEntity<?> getMenuPublico(@PathVariable String slug) {
        return ResponseEntity.ok(servicioRestaurante.getPlatosPorSlug(slug));
    }

    // --- ENDPOINTS PRIVADOS (Aislados por el restaurante del usuario logueado) ---

    @GetMapping("/mi-restaurante")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MiRestauranteResponse> getMiRestaurante(Authentication authentication) {
        Restaurante restaurante = getUsuarioAutenticado(authentication).getRestaurante();
        if (restaurante == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        return ResponseEntity.ok(new MiRestauranteResponse(
                restaurante.getId(),
                restaurante.getNombre(),
                restaurante.getSlug(),
                restaurante.getCodigoInvitacion(),
                restaurante.getLogoUrl(),
                restaurante.getColorPrimario(),
                restaurante.getColorSecundario(),
                restaurante.getTipografia(),
                restaurante.isPagoAlPedir()
        ));
    }

    @PutMapping("/mi-restaurante/personalizacion")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MiRestauranteResponse> actualizarPersonalizacion(
            @RequestBody PersonalizacionRestauranteRequest request,
            Authentication authentication) {
        Restaurante restaurante = getUsuarioAutenticado(authentication).getRestaurante();
        if (restaurante == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        Restaurante actualizado = servicioRestaurante.actualizarPersonalizacion(restaurante.getId(), request);
        return ResponseEntity.ok(new MiRestauranteResponse(
                actualizado.getId(),
                actualizado.getNombre(),
                actualizado.getSlug(),
                actualizado.getCodigoInvitacion(),
                actualizado.getLogoUrl(),
                actualizado.getColorPrimario(),
                actualizado.getColorSecundario(),
                actualizado.getTipografia(),
                actualizado.isPagoAlPedir()
        ));
    }

    @PatchMapping("/mi-restaurante/pago")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MiRestauranteResponse> actualizarModoPago(
            @RequestBody ActualizarModoPagoRequest request,
            Authentication authentication) {
        Restaurante restaurante = getUsuarioAutenticado(authentication).getRestaurante();
        if (restaurante == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        Restaurante actualizado = servicioRestaurante.actualizarModoPago(
                restaurante.getId(),
                request.pagoAlPedir()
        );
        return ResponseEntity.ok(new MiRestauranteResponse(
                actualizado.getId(),
                actualizado.getNombre(),
                actualizado.getSlug(),
                actualizado.getCodigoInvitacion(),
                actualizado.getLogoUrl(),
                actualizado.getColorPrimario(),
                actualizado.getColorSecundario(),
                actualizado.getTipografia(),
                actualizado.isPagoAlPedir()
        ));
    }

    @GetMapping("/mi-restaurante/nombre")
    public ResponseEntity<NombreRestauranteResponse> getNombreRestaurante(Authentication authentication) {
        Restaurante restaurante = getUsuarioAutenticado(authentication).getRestaurante();
        if (restaurante == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        return ResponseEntity.ok(new NombreRestauranteResponse(restaurante.getNombre()));
    }

    @GetMapping("/admin/metricas")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServicioRestauranteImpl.MetricasRestaurante> obtenerMetricas(
            Authentication authentication) {
        Restaurante restaurante = getUsuarioAutenticado(authentication).getRestaurante();
        if (restaurante == null) {
            throw new IllegalStateException("El usuario no pertenece a ningún restaurante.");
        }
        Long restauranteId = restaurante.getId();
        return ResponseEntity.ok(servicioRestaurante.obtenerMetricas(restauranteId));
    }

    @GetMapping("/platos")
    public ResponseEntity<?> getPlatos(Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.getPlatos(restauranteId));
    }

    @GetMapping("/recursos")
    public ResponseEntity<?> getRecursos(
            @RequestParam(required = false) TipoIngrediente tipo,
            @RequestParam(required = false) String busqueda,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.getRecursos(restauranteId, tipo, busqueda));
    }

    @PostMapping("/ingredientes")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<?> crearIngrediente(
            @RequestBody @Valid CreateIngrediente ingrediente,
            Authentication authentication) {
        Usuario usuario = getUsuarioAutenticado(authentication);
        return ResponseEntity.ok(servicioRestaurante.crearIngrediente(ingrediente, usuario.getRestaurante()));
    }

    @PatchMapping("/ingredientes/{id}/stock")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> reponerStockIngrediente(
            @PathVariable Long id,
            @RequestBody @Valid ReponerStockIngredienteRequest solicitud,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        servicioRestaurante.reponerStockIngrediente(id, solicitud.cantidad(), restauranteId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/platos")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<?> crearPlato(
            @RequestBody @Valid PlatoDTO plato,
            Authentication authentication) {
        Usuario usuario = getUsuarioAutenticado(authentication);
        return ResponseEntity.ok(servicioRestaurante.crearPlato(plato, usuario.getRestaurante()));
    }

    @PutMapping("/productos/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<?> editarProducto(
            @PathVariable Long id,
            @RequestBody @Valid PlatoDTO plato,
            Authentication authentication) {
        Usuario usuario = getUsuarioAutenticado(authentication);
        return ResponseEntity.ok(servicioRestaurante.editarProducto(id, plato, usuario.getRestaurante()));
    }

    @DeleteMapping("/productos/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<Void> eliminarProducto(@PathVariable Long id, Authentication authentication) {
        Usuario usuario = getUsuarioAutenticado(authentication);
        servicioRestaurante.eliminarProducto(id, usuario.getRestaurante());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/pedido")
    public ResponseEntity<?> hacerPedido(
            @RequestBody @Valid PedidoDTO pedidoDTO,
            Authentication authentication) {
        Usuario usuarioLogueado = getUsuarioAutenticado(authentication);
        Long restauranteId = usuarioLogueado.getRestaurante().getId();

        List<DetallePedido> pedido = new ArrayList<>();
        for (SendPedidoDTO productoCantidad : pedidoDTO.getProductoCantidad()) {
            // Buscamos el plato verificando que pertenezca al mismo restaurante (evita IDOR)
            Producto producto = servicioRestaurante
                    .getProductoPorIdYRestaurante(productoCantidad.getIdProducto(), restauranteId)
                    .orElseThrow(() -> new RuntimeException("Plato no encontrado en este restaurante"));

            DetallePedido detalle = new DetallePedido();
            detalle.setProducto(producto);
            detalle.setCantidad(productoCantidad.getCantidad());
            detalle.setSubtotal(detalle.getCantidad() * detalle.getProducto().getPrecio());
            pedido.add(detalle);
        }

        return ResponseEntity.ok(
                servicioRestaurante.hacerPedido(
                        pedido,
                        usuarioLogueado,
                        usuarioLogueado.getRestaurante(),
                        pedidoDTO.getNumeroMesa()
                )
        );
    }

    @GetMapping("/pedidos")
    public ResponseEntity<Page<Pedido>> obtenerPedidos(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        Pageable pageable = PageRequest.of(page, size, Sort.by("id").descending());
        return ResponseEntity.ok(servicioRestaurante.obtenerTodosLosPedidos(restauranteId, pageable));
    }

    @PatchMapping("/pedidos/{id}/demora")
    @PreAuthorize("hasAnyRole('COCINERO', 'ADMIN', 'CAMARERO')")
    public ResponseEntity<Pedido> actualizarDemoraPedido(
            @PathVariable Long id,
            @RequestBody ActualizarDemoraRequest solicitud,
            Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        Integer minutosExtra = solicitud == null ? null : solicitud.minutosExtra();
        if (minutosExtra == null && solicitud != null && solicitud.minutosDemoraEstimada() != null) {
            Pedido pedidoActual = servicioRestaurante.getPedidoPorIdYRestaurante(id, restauranteId)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", id));
            int demoraActual = pedidoActual.getMinutosDemoraEstimada() == null
                    ? 15
                    : pedidoActual.getMinutosDemoraEstimada();
            minutosExtra = solicitud.minutosDemoraEstimada() - demoraActual;
        }

        return ResponseEntity.ok(
                servicioRestaurante.actualizarDemoraPedido(
                        id,
                        restauranteId,
                        minutosExtra
                )
        );
    }

    @DeleteMapping("/pedido/{id}")
    public ResponseEntity<Void> eliminarPedido(@PathVariable Long id, Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        servicioRestaurante.eliminarPedido(id, restauranteId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/pedidos/{id}/cancelar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE', 'CAMARERO')")
    public ResponseEntity<Pedido> cancelarPedido(@PathVariable Long id, Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.cancelarPedido(id, restauranteId));
    }

    @PatchMapping("/pedidos/{id}/cerrar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE', 'CAMARERO')")
    public ResponseEntity<Pedido> cerrarPedido(@PathVariable Long id, Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.cerrarPedido(id, restauranteId));
    }

    @PostMapping("/mesas/{numeroMesa}/cerrar")
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE', 'CAMARERO')")
    public ResponseEntity<List<Pedido>> cerrarMesa(
            @PathVariable Integer numeroMesa,
            Authentication authentication) {
        if (numeroMesa < 1) {
            return ResponseEntity.badRequest().build();
        }
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.cerrarPedidosActivosPorMesa(restauranteId, numeroMesa));
    }

    @GetMapping("/pedido/{id}")
    public ResponseEntity<?> getPedidoPorId(@PathVariable Long id, Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        Pedido pedido = servicioRestaurante.getPedidoPorIdYRestaurante(id, restauranteId)
                .orElseThrow(() -> new RuntimeException("El pedido con ID " + id + " no existe"));
        return ResponseEntity.ok(pedido);
    }

    @GetMapping("/ingredientes/bajostock")
    public ResponseEntity<?> encontrarIngredientesParaReponer(Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.encontrarIngredientesParaReponer(restauranteId));
    }

    @GetMapping("/productos/masvendidos")
    public ResponseEntity<?> encontrarLos3ProductosMasVendidos(Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.encontrarLos3ProductosMasVendidos(restauranteId));
    }

    @GetMapping("/productos/menosvendidos")
    public ResponseEntity<?> encontrarLos3ProductosMenosVendidos(Authentication authentication) {
        Long restauranteId = getUsuarioAutenticado(authentication).getRestaurante().getId();
        return ResponseEntity.ok(servicioRestaurante.encontrarLos3ProductosMenosVendidos(restauranteId));
    }

    public record ActualizarDemoraRequest(Integer minutosExtra, Integer minutosDemoraEstimada) {}
}
