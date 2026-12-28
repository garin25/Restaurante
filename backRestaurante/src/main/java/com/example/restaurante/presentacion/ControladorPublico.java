package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioCategoria;
import com.example.restaurante.dominio.MercadoPagoService;
import com.example.restaurante.dominio.ServicioRestaurante;
import com.example.restaurante.dominio.ServicioStock;
import com.example.restaurante.dto.CartaPublicaResponse;
import com.example.restaurante.dto.PedidoMesaActivaResponse;
import com.example.restaurante.dto.PedidoPublicoRequest;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public/restaurantes/{restauranteId}")
public class ControladorPublico {

    private final RepositorioRestaurante repositorioRestaurante;
    private final RepositorioPedido repositorioPedido;
    private final MercadoPagoService mercadoPagoService;
    private final ServicioCategoria servicioCategoria;
    private final ServicioRestaurante servicioRestaurante;
    private final ServicioStock servicioStock;
    private final SimpMessagingTemplate messagingTemplate;

    public ControladorPublico(
            RepositorioRestaurante repositorioRestaurante,
            RepositorioPedido repositorioPedido,
            MercadoPagoService mercadoPagoService,
            ServicioCategoria servicioCategoria,
            ServicioRestaurante servicioRestaurante,
            ServicioStock servicioStock,
            SimpMessagingTemplate messagingTemplate) {
        this.repositorioRestaurante = repositorioRestaurante;
        this.repositorioPedido = repositorioPedido;
        this.mercadoPagoService = mercadoPagoService;
        this.servicioCategoria = servicioCategoria;
        this.servicioRestaurante = servicioRestaurante;
        this.servicioStock = servicioStock;
        this.messagingTemplate = messagingTemplate;
    }

    @GetMapping("/carta")
    public ResponseEntity<CartaPublicaResponse> getCartaPublica(@PathVariable Long restauranteId) {
        Restaurante restaurante = repositorioRestaurante.findById(restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", restauranteId));

        List<Categoria> categorias = servicioCategoria.listarPorRestaurante(restauranteId, true);
        List<Producto> productos = servicioRestaurante.getPlatos(restauranteId);

        return ResponseEntity.ok(new CartaPublicaResponse(
                restaurante.getNombre(),
                restaurante.getLogoUrl(),
                restaurante.getColorPrimario(),
                restaurante.getColorSecundario(),
                restaurante.getTipografia(),
                restaurante.isPagoAlPedir(),
                categorias,
                productos
        ));
    }

    @PostMapping("/pedidos")
    @Transactional
    public ResponseEntity<Pedido> crearPedidoPublico(
            @PathVariable Long restauranteId,
            @RequestBody @Valid PedidoPublicoRequest request) {
        Restaurante restaurante = repositorioRestaurante.findById(restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", restauranteId));

        Pedido pedido = new Pedido();
        pedido.setUsuario(null);
        pedido.setRestaurante(restaurante);
        pedido.setEstado(EstadoPedido.PENDIENTE);
        pedido.setNumeroMesa(request.numeroMesa());
        pedido.setSesionMesaId(request.sesionMesaId().trim());

        List<DetallePedido> detalles = new ArrayList<>();
        for (PedidoPublicoRequest.ItemPedidoPublicoRequest item : request.items()) {
            Producto producto = servicioRestaurante.getProductoPorIdYRestaurante(item.productoId(), restauranteId)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto", item.productoId()));

            DetallePedido detalle = new DetallePedido();
            detalle.setProducto(producto);
            detalle.setCantidad(item.cantidad());
            detalle.setObservaciones(item.observaciones() != null ? item.observaciones().trim() : null);
            detalle.setSubtotal(item.cantidad() * producto.getPrecio());
            detalle.setPedido(pedido);
            detalles.add(detalle);
        }

        servicioStock.descontarStock(detalles, restauranteId);

        pedido.setDetalles(detalles);
        pedido.setPrecioFinal(servicioRestaurante.calcularPrecioFinal(detalles));

        Pedido pedidoGuardado = repositorioPedido.save(pedido);

        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoGuardado
        );
        servicioRestaurante.notificarNuevoPedido(pedidoGuardado);

        return ResponseEntity.status(HttpStatus.CREATED).body(pedidoGuardado);
    }

    @GetMapping("/mesas/{sesionMesaId}/pedidos")
    public ResponseEntity<List<Pedido>> getPedidosPorSesionMesa(
            @PathVariable Long restauranteId,
            @PathVariable String sesionMesaId) {
        return ResponseEntity.ok(
                repositorioPedido.findByRestauranteIdAndSesionMesaIdOrderByFechaDescIdDesc(restauranteId, sesionMesaId)
        );
    }

    @GetMapping("/mesas/{numeroMesa}/pedidos-activos")
    public ResponseEntity<List<PedidoMesaActivaResponse>> getPedidosActivosPorMesa(
            @PathVariable Long restauranteId,
            @PathVariable Integer numeroMesa) {
        if (numeroMesa < 1) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(
                servicioRestaurante.obtenerPedidosActivosPorMesa(restauranteId, numeroMesa)
                        .stream()
                        .map(PedidoMesaActivaResponse::desde)
                        .toList()
        );
    }

    @PostMapping("/mesas/{numeroMesa}/pagar")
    public ResponseEntity<Map<String, String>> pagarMesa(
            @PathVariable Long restauranteId,
            @PathVariable Integer numeroMesa) {
        if (numeroMesa < 1) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(Map.of(
                "initPoint",
                mercadoPagoService.crearPreferenciaMesa(restauranteId, numeroMesa)
        ));
    }

    @PostMapping("/mesas/{sesionMesaId}/pedir-cuenta")
    public ResponseEntity<List<Pedido>> pedirCuenta(
            @PathVariable Long restauranteId,
            @PathVariable String sesionMesaId) {
        return ResponseEntity.ok(
                servicioRestaurante.solicitarCuentaPorSesionMesa(restauranteId, sesionMesaId)
        );
    }

    @PostMapping("/mesas/numero/{numeroMesa}/pedir-cuenta")
    public ResponseEntity<List<Pedido>> pedirCuentaPorMesa(
            @PathVariable Long restauranteId,
            @PathVariable Integer numeroMesa) {
        if (numeroMesa < 1) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(
                servicioRestaurante.solicitarCuentaPorNumeroMesa(restauranteId, numeroMesa)
        );
    }
}
