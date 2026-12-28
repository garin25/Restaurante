package com.example.restaurante.dominio;

import com.example.restaurante.dto.*;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class ServicioRestauranteImpl implements ServicioRestaurante {

    private static final Logger logger = LoggerFactory.getLogger(ServicioRestauranteImpl.class);

    private final RepositorioIngrediente repositorioIngrediente;
    private final RepositorioProducto repositorioProducto;
    private final RepositorioPedido repositorioPedido;
    private final RepositorioRestaurante repositorioRestaurante;
    private final RepositorioCategoria repositorioCategoria;
    private final ServicioStock servicioStock;
    private final SimpMessagingTemplate messagingTemplate;
    private final PushNotificationService pushNotificationService;

    public ServicioRestauranteImpl(
            RepositorioIngrediente repositorioIngrediente,
            RepositorioProducto repositorioProducto,
            RepositorioPedido repositorioPedido,
            RepositorioRestaurante repositorioRestaurante,
            RepositorioCategoria repositorioCategoria,
            ServicioStock servicioStock,
            SimpMessagingTemplate messagingTemplate,
            PushNotificationService pushNotificationService) {
        this.repositorioIngrediente = repositorioIngrediente;
        this.repositorioProducto = repositorioProducto;
        this.repositorioPedido = repositorioPedido;
        this.repositorioRestaurante = repositorioRestaurante;
        this.repositorioCategoria = repositorioCategoria;
        this.servicioStock = servicioStock;
        this.messagingTemplate = messagingTemplate;
        this.pushNotificationService = pushNotificationService;
    }

    @Override
    public List<Producto> getPlatos(Long restauranteId) {
        List<Producto> productos = repositorioProducto.findByRestauranteIdAndActivoTrue(restauranteId);
        List<Producto> platosDisponibles = new ArrayList<>();
        for (Producto producto : productos) {
            if (servicioStock.hayStockPara(producto.getIngredientes(), 1, restauranteId)) {
                platosDisponibles.add(producto);
            }
        }
        return platosDisponibles;
    }

    @Override
    public List<Producto> getPlatosPorSlug(String slug) {
        Restaurante restaurante = repositorioRestaurante.findBySlug(slug)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", 0L));
        return getPlatos(restaurante.getId());
    }

    @Override
    public Restaurante actualizarPersonalizacion(
            Long restauranteId,
            PersonalizacionRestauranteRequest request) {
        Restaurante restaurante = repositorioRestaurante.findById(restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", restauranteId));
        restaurante.setLogoUrl(normalizarCampoOpcional(request.logoUrl()));
        restaurante.setColorPrimario(normalizarCampoOpcional(request.colorPrimario()));
        restaurante.setColorSecundario(normalizarCampoOpcional(request.colorSecundario()));
        restaurante.setTipografia(normalizarCampoOpcional(request.tipografia()));
        return repositorioRestaurante.save(restaurante);
    }

    @Override
    public Restaurante actualizarModoPago(Long restauranteId, boolean pagoAlPedir) {
        Restaurante restaurante = repositorioRestaurante.findById(restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Restaurante", restauranteId));
        restaurante.setPagoAlPedir(pagoAlPedir);
        return repositorioRestaurante.save(restaurante);
    }

    private String normalizarCampoOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }

    @Override
    @Transactional
    public Pedido hacerPedido(
            List<DetallePedido> pedidoFront,
            Usuario usuario,
            Restaurante restaurante,
            Integer numeroMesa) {
        Pedido pedido = new Pedido();
        pedido.setUsuario(usuario);
        pedido.setRestaurante(restaurante);
        pedido.setNumeroMesa(numeroMesa);
        boolean creadoPorPersonalAutorizado = usuario != null
                && usuario.getRoles() != null
                && (usuario.getRoles().contains(RolNombre.ROLE_CAMARERO)
                || usuario.getRoles().contains(RolNombre.ROLE_ADMIN));
        pedido.setEstado(creadoPorPersonalAutorizado ? EstadoPedido.EN_COCINA : EstadoPedido.PENDIENTE);
        if (pedido.getEstado() == EstadoPedido.EN_COCINA && pedido.getFechaEnCocina() == null) {
            pedido.setFechaEnCocina(LocalDateTime.now());
        }

        for (DetallePedido productoPedido : pedidoFront) {
            Producto producto = repositorioProducto
                    .findByIdAndRestauranteId(productoPedido.getProducto().getId(), restaurante.getId())
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto", productoPedido.getProducto().getId()));

            productoPedido.setProducto(producto);
            productoPedido.setPedido(pedido);
        }

        // Validación y descuento atómico acumulado en una sola transacción
        servicioStock.descontarStock(pedidoFront, restaurante.getId());

        pedido.setDetalles(pedidoFront);
        pedido.setPrecioFinal(calcularPrecioFinal(pedidoFront));

        Pedido pedidoGuardado = repositorioPedido.save(pedido);

        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restaurante.getId() + "/pedidos",
                pedidoGuardado
        );
        notificarNuevoPedido(pedidoGuardado);
        return pedidoGuardado;
    }

    @Override
    public void notificarNuevoPedido(Pedido pedido) {
        if (pedido.getRestaurante() == null) {
            return;
        }

        String mesa = pedido.getNumeroMesa() == null
                ? "Mesa sin asignar"
                : "Mesa #" + pedido.getNumeroMesa();
        if (pedido.getEstado() == EstadoPedido.EN_COCINA) {
            List<String> roles = List.of(RolNombre.ROLE_COCINERO.name());
            String productos = pedido.getDetalles().stream()
                    .filter(detalle -> detalle.getProducto() != null
                            && detalle.getProducto().getNombre() != null)
                    .map(detalle -> (detalle.getCantidad() == null ? 0 : detalle.getCantidad().intValue())
                            + "x " + detalle.getProducto().getNombre())
                    .collect(Collectors.joining(", "));
            if (productos.isBlank()) {
                productos = "Productos no disponibles";
            }
            String mesaNumero = pedido.getNumeroMesa() == null
                    ? "sin asignar"
                    : "#" + pedido.getNumeroMesa();
            logger.info(
                    "Enviando push de pedido: estado={}, restauranteId={}, roles={}, pedidoId={}, mesa={}",
                    pedido.getEstado(),
                    pedido.getRestaurante().getId(),
                    roles,
                    pedido.getId(),
                    mesaNumero
            );
            pushNotificationService.enviarNotificacion(
                    pedido.getRestaurante().getId(),
                    roles,
                    "Nuevo pedido - Mesa " + mesaNumero,
                    productos,
                    "/pedidos"
            );
        } else if (pedido.getEstado() == EstadoPedido.PENDIENTE) {
            List<String> roles = List.of(RolNombre.ROLE_CAMARERO.name());
            logger.info(
                    "Enviando push de pedido: estado={}, restauranteId={}, roles={}, pedidoId={}, mesa={}",
                    pedido.getEstado(),
                    pedido.getRestaurante().getId(),
                    roles,
                    pedido.getId(),
                    mesa
            );
            pushNotificationService.enviarNotificacion(
                    pedido.getRestaurante().getId(),
                    roles,
                    "Nuevo pedido",
                    mesa + ": nuevo pedido recibido.",
                    "/pedidos"
            );
        }
    }

    @Override
    public double calcularPrecioFinal(List<DetallePedido> productos) {
        double precioFinal = 0.0;
        for (DetallePedido producto : productos) {
            precioFinal = precioFinal + producto.getSubtotal();
        }
        return precioFinal;
    }

    @Override
    public Page<Pedido> obtenerTodosLosPedidos(Long restauranteId, Pageable pageable) {
        return repositorioPedido.findByRestauranteId(restauranteId, pageable);
    }

    @Transactional(readOnly = true)
    public MetricasRestaurante obtenerMetricas(Long restauranteId) {
        LocalDate hoy = LocalDate.now();
        LocalDate primerDia = hoy.minusDays(6);
        LocalDateTime desde = primerDia.atStartOfDay();
        LocalDateTime hasta = hoy.plusDays(1).atStartOfDay();

        List<RepositorioPedido.VentaDiariaProjection> ventasRegistradas =
                repositorioPedido.obtenerVentasPorDia(restauranteId, desde, hasta);
        Map<LocalDate, RepositorioPedido.VentaDiariaProjection> ventasPorFecha = ventasRegistradas.stream()
                .collect(Collectors.toMap(RepositorioPedido.VentaDiariaProjection::getFecha, Function.identity()));

        List<VentaDiaria> ventasUltimos7Dias = new ArrayList<>();
        for (int diasAtras = 6; diasAtras >= 0; diasAtras--) {
            LocalDate fecha = hoy.minusDays(diasAtras);
            RepositorioPedido.VentaDiariaProjection venta = ventasPorFecha.get(fecha);
            ventasUltimos7Dias.add(new VentaDiaria(
                    fecha,
                    venta == null ? 0.0 : venta.getTotal(),
                    venta == null ? 0L : venta.getCantidadPedidos()
            ));
        }

        VentaDiaria ventasHoy = ventasUltimos7Dias.get(ventasUltimos7Dias.size() - 1);
        List<ProductoMasVendido> topProductos = repositorioPedido
                .obtenerTopProductosMasVendidos(restauranteId)
                .stream()
                .map(producto -> new ProductoMasVendido(
                        producto.getNombreProducto(),
                        producto.getCantidadVendida()
                ))
                .toList();

        return new MetricasRestaurante(
                ventasHoy.total(),
                ventasHoy.cantidadPedidos(),
                ventasUltimos7Dias,
                topProductos
        );
    }

    @Override
    @Transactional
    public List<Pedido> solicitarCuentaPorSesionMesa(Long restauranteId, String sesionMesaId) {
        List<Pedido> pedidosActivos = repositorioPedido
                .findByRestauranteIdAndSesionMesaIdOrderByFechaDescIdDesc(restauranteId, sesionMesaId)
                .stream()
                .filter(pedido -> pedido.getEstado() == EstadoPedido.PENDIENTE
                        || pedido.getEstado() == EstadoPedido.EN_COCINA
                        || pedido.getEstado() == EstadoPedido.LISTO)
                .toList();

        List<Pedido> pedidosNuevosParaGuardar = new ArrayList<>();
        for (Pedido pedido : pedidosActivos) {
            if (!pedido.isCuentaSolicitada()) {
                pedido.setCuentaSolicitada(true);
                pedidosNuevosParaGuardar.add(pedido);
            }
        }

        List<Pedido> pedidosActualizados = repositorioPedido.saveAll(pedidosNuevosParaGuardar);
        for (Pedido pedido : pedidosActualizados) {
            messagingTemplate.convertAndSend(
                    "/topic/restaurante/" + restauranteId + "/pedidos",
                    pedido
            );
        }
        if (!pedidosActualizados.isEmpty()) {
            notificarSolicitudCuenta(restauranteId, pedidosActualizados.get(0).getNumeroMesa());
        }

        return pedidosActivos;
    }

    @Override
    @Transactional
    public List<Pedido> solicitarCuentaPorNumeroMesa(Long restauranteId, Integer numeroMesa) {
        List<Pedido> pedidosActivos = repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                restauranteId,
                numeroMesa,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        );

        List<Pedido> pedidosParaGuardar = new ArrayList<>();
        for (Pedido pedido : pedidosActivos) {
            if (!pedido.isCuentaSolicitada()) {
                pedido.setCuentaSolicitada(true);
                pedidosParaGuardar.add(pedido);
            }
        }

        List<Pedido> pedidosActualizados = repositorioPedido.saveAll(pedidosParaGuardar);
        for (Pedido pedido : pedidosActualizados) {
            messagingTemplate.convertAndSend(
                    "/topic/restaurante/" + restauranteId + "/pedidos",
                    pedido
            );
        }
        if (!pedidosActualizados.isEmpty()) {
            notificarSolicitudCuenta(restauranteId, numeroMesa);
        }

        Map<Long, Pedido> actualizadosPorId = pedidosActualizados.stream()
                .collect(Collectors.toMap(Pedido::getId, Function.identity()));
        return pedidosActivos.stream()
                .map(pedido -> actualizadosPorId.getOrDefault(pedido.getId(), pedido))
                .toList();
    }

    private void notificarSolicitudCuenta(Long restauranteId, Integer numeroMesa) {
        String body = numeroMesa == null
                ? "Una mesa solicitó la cuenta."
                : "La mesa #" + numeroMesa + " solicitó la cuenta.";
        pushNotificationService.enviarNotificacion(
                restauranteId,
                List.of(RolNombre.ROLE_CAMARERO.name(), RolNombre.ROLE_ADMIN.name()),
                "Solicitud de cuenta",
                body,
                "/pedidos"
        );
    }

    @Override
    @Transactional(readOnly = true)
    public List<Pedido> obtenerPedidosActivosPorMesa(Long restauranteId, Integer numeroMesa) {
        return repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                restauranteId,
                numeroMesa,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        );
    }

    @Override
    @Transactional
    public Pedido cancelarPedido(Long id, Long restauranteId) {
        Pedido pedido = repositorioPedido.findByIdAndRestauranteId(id, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", id));
        if (pedido.getEstado() == EstadoPedido.CANCELADO || pedido.getEstado() == EstadoPedido.CERRADO) {
            throw new IllegalStateException("El pedido ya está cancelado o cerrado");
        }
        if (pedido.getEstado() == EstadoPedido.PENDIENTE) {
            servicioStock.devolverStock(pedido.getDetalles(), restauranteId);
        }
        pedido.setEstado(EstadoPedido.CANCELADO);
        pedido.setCuentaSolicitada(false);
        Pedido pedidoActualizado = repositorioPedido.save(pedido);
        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoActualizado
        );
        return pedidoActualizado;
    }

    @Override
    @Transactional
    public Pedido cerrarPedido(Long id, Long restauranteId) {
        Pedido pedido = repositorioPedido.findByIdAndRestauranteId(id, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", id));
        if (pedido.getEstado() != EstadoPedido.LISTO) {
            throw new IllegalStateException("Solo se puede cerrar un pedido que esté LISTO");
        }
        pedido.setEstado(EstadoPedido.CERRADO);
        pedido.setCuentaSolicitada(false);
        Pedido pedidoActualizado = repositorioPedido.save(pedido);
        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoActualizado
        );
        return pedidoActualizado;
    }

    @Override
    @Transactional
    public List<Pedido> cerrarPedidosActivosPorMesa(Long restauranteId, Integer numeroMesa) {
        List<Pedido> pedidosActivos = repositorioPedido.findPedidosActivosPorRestauranteYNumeroMesa(
                restauranteId,
                numeroMesa,
                List.of(EstadoPedido.CANCELADO, EstadoPedido.CERRADO)
        );
        for (Pedido pedido : pedidosActivos) {
            pedido.setEstado(EstadoPedido.CERRADO);
            pedido.setCuentaSolicitada(false);
        }

        List<Pedido> pedidosCerrados = repositorioPedido.saveAll(pedidosActivos);
        for (Pedido pedido : pedidosCerrados) {
            messagingTemplate.convertAndSend(
                    "/topic/restaurante/" + restauranteId + "/pedidos",
                    pedido
            );
        }
        return pedidosCerrados;
    }

    public Pedido actualizarDemoraPedido(Long pedidoId, Long restauranteId, Integer minutosExtra) {
        if (minutosExtra == null || minutosExtra <= 0) {
            throw new IllegalArgumentException("Los minutos extra deben ser mayores a cero");
        }

        Pedido pedido = repositorioPedido.findByIdAndRestauranteId(pedidoId, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", pedidoId));
        if (pedido.getEstado() != EstadoPedido.EN_COCINA) {
            throw new IllegalStateException("Solo se puede actualizar la demora de un pedido EN_COCINA");
        }

        int demoraActual = pedido.getMinutosDemoraEstimada() == null
                ? 15
                : pedido.getMinutosDemoraEstimada();
        if (minutosExtra > Integer.MAX_VALUE - demoraActual) {
            throw new IllegalArgumentException("La demora estimada supera el límite permitido");
        }
        pedido.setMinutosDemoraEstimada(demoraActual + minutosExtra);
        Pedido pedidoActualizado = repositorioPedido.save(pedido);

        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restauranteId + "/pedidos",
                pedidoActualizado
        );
        return pedidoActualizado;
    }

    @Override
    public Producto crearPlato(PlatoDTO plato, Restaurante restaurante) {
        Categoria categoria = repositorioCategoria
                .findByIdAndRestauranteId(plato.getCategoriaId(), restaurante.getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoria", plato.getCategoriaId()));

        List<ProductoIngrediente> ingredientes = new ArrayList<>();
        if (plato.getIngredientes() != null && !plato.getIngredientes().isEmpty()) {
            for (IngredienteDTO ingredienteDTO : plato.getIngredientes()) {
                Ingrediente ingrediente = repositorioIngrediente
                        .findByIdAndRestauranteId(ingredienteDTO.getIngredienteId(), restaurante.getId())
                        .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", ingredienteDTO.getIngredienteId()));

                ProductoIngrediente ing = new ProductoIngrediente();
                ing.setIngrediente(ingrediente);
                ing.setCantidad(ingredienteDTO.getCantidad());
                ingredientes.add(ing);
            }
        }
        Producto productoNuevo = new Producto();
        productoNuevo.setNombre(plato.getNombre());
        productoNuevo.setPrecio(plato.getPrecio());
        productoNuevo.setIngredientes(ingredientes);
        productoNuevo.setDescripcion(plato.getDescripcion());
        productoNuevo.setCategoria(categoria);
        productoNuevo.setImagenUrl(plato.getImagenUrl());
        productoNuevo.setTiempoDeCoccion(plato.getTiempoDeCoccion());
        productoNuevo.setRestaurante(restaurante);

        return repositorioProducto.save(productoNuevo);
    }

    public Producto editarProducto(Long id, PlatoDTO plato, Restaurante restaurante) {
        Producto producto = repositorioProducto
                .findByIdAndRestauranteIdAndActivoTrue(id, restaurante.getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto", id));

        Categoria categoria = repositorioCategoria
                .findByIdAndRestauranteId(plato.getCategoriaId(), restaurante.getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoria", plato.getCategoriaId()));

        producto.setNombre(plato.getNombre());
        producto.setDescripcion(plato.getDescripcion());
        producto.setPrecio(plato.getPrecio());
        producto.setCategoria(categoria);
        producto.setImagenUrl(plato.getImagenUrl());
        producto.setTiempoDeCoccion(plato.getTiempoDeCoccion());

        List<ProductoIngrediente> ingredientesActualizados = construirIngredientes(plato, restaurante.getId());
        producto.getIngredientes().clear();
        producto.getIngredientes().addAll(ingredientesActualizados);

        return repositorioProducto.save(producto);
    }

    public Producto eliminarProducto(Long id, Restaurante restaurante) {
        Producto producto = repositorioProducto
                .findByIdAndRestauranteIdAndActivoTrue(id, restaurante.getId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto", id));
        producto.setActivo(false);
        return repositorioProducto.save(producto);
    }

    private List<ProductoIngrediente> construirIngredientes(PlatoDTO plato, Long restauranteId) {
        List<ProductoIngrediente> ingredientes = new ArrayList<>();
        if (plato.getIngredientes() != null) {
            for (IngredienteDTO ingredienteDTO : plato.getIngredientes()) {
                Ingrediente ingrediente = repositorioIngrediente
                        .findByIdAndRestauranteId(ingredienteDTO.getIngredienteId(), restauranteId)
                        .orElseThrow(() -> new RecursoNoEncontradoException(
                                "Ingrediente", ingredienteDTO.getIngredienteId()));

                ProductoIngrediente productoIngrediente = new ProductoIngrediente();
                productoIngrediente.setIngrediente(ingrediente);
                productoIngrediente.setCantidad(ingredienteDTO.getCantidad());
                ingredientes.add(productoIngrediente);
            }
        }
        return ingredientes;
    }

    @Override
    public RecursosDTO getRecursos(Long restauranteId) {
        return getRecursos(restauranteId, null, null);
    }

    @Override
    public RecursosDTO getRecursos(Long restauranteId, TipoIngrediente tipo, String busqueda) {
        RecursosDTO recursosDTO = new RecursosDTO();

        String textoBusqueda = busqueda == null ? "" : busqueda.trim().toLowerCase(Locale.ROOT);
        List<DtoIngrediente> listaIngredientes = repositorioIngrediente.obtenerIngredientesOptimizados(restauranteId)
                .stream()
                .filter(ingrediente -> tipo == null || ingrediente.getTipo() == tipo)
                .filter(ingrediente -> textoBusqueda.isEmpty()
                        || ingrediente.getNombre().toLowerCase(Locale.ROOT).contains(textoBusqueda))
                .toList();
        recursosDTO.setIngredientes(listaIngredientes);

        List<Categoria> categoriasActivas = repositorioCategoria
                .findByRestauranteIdAndActivaTrueOrderByOrdenAscNombreAsc(restauranteId);
        recursosDTO.setCategorias(categoriasActivas);

        List<String> listaTiposIngredientes = Arrays.stream(TipoIngrediente.values())
                .map(TipoIngrediente::name)
                .toList();
        recursosDTO.setTiposIngrediente(listaTiposIngredientes);

        return recursosDTO;
    }

    @Override
    public Ingrediente crearIngrediente(CreateIngrediente ingrediente, Restaurante restaurante) {
        Ingrediente ingredienteNuevo = new Ingrediente();
        ingredienteNuevo.setNombre(ingrediente.getNombre());
        ingredienteNuevo.setTipo(ingrediente.getTipo());
        ingredienteNuevo.setStockActual(ingrediente.getStockActual());
        ingredienteNuevo.setStockMinimo(ingrediente.getStockMinimo());
        ingredienteNuevo.setRestaurante(restaurante);
        return repositorioIngrediente.save(ingredienteNuevo);
    }

    @Override
    public void reponerStockIngrediente(Long ingredienteId, Long cantidad, Long restauranteId) {
        if (cantidad == null || cantidad < 1) {
            throw new IllegalArgumentException("La cantidad a reponer debe ser mayor a cero.");
        }
        Ingrediente ingrediente = repositorioIngrediente.findByIdAndRestauranteIdWithLock(ingredienteId, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Ingrediente", ingredienteId));
        if (ingrediente.getStockActual() > Long.MAX_VALUE - cantidad) {
            throw new IllegalArgumentException("La cantidad supera el stock máximo permitido.");
        }
        ingrediente.setStockActual(ingrediente.getStockActual() + cantidad);
    }

    @Override
    public Optional<Producto> getProductoPorIdYRestaurante(Long id, Long restauranteId) {
        return repositorioProducto.findByIdAndRestauranteId(id, restauranteId);
    }

    @Override
    public Optional<Pedido> getPedidoPorIdYRestaurante(Long id, Long restauranteId) {
        return repositorioPedido.findByIdAndRestauranteId(id, restauranteId);
    }

    @Override
    @Transactional
    public void eliminarPedido(Long id, Long restauranteId) {
        Pedido pedido = repositorioPedido.findByIdAndRestauranteId(id, restauranteId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido", id));

        if (pedido.getEstado() != EstadoPedido.PENDIENTE) {
            throw new IllegalStateException("Para eliminar un pedido este debe estar en estado PENDIENTE");
        }

        // Devolvemos el stock descontado al crearse el pedido
        servicioStock.devolverStock(pedido.getDetalles(), restauranteId);
        repositorioPedido.delete(pedido);
    }

    @Override
    public List<Ingrediente> encontrarIngredientesParaReponer(Long restauranteId) {
        return repositorioIngrediente.encontrarIngredientesParaReponer(restauranteId);
    }

    @Override
    public List<Producto> encontrarLos3ProductosMasVendidos(Long restauranteId) {
        return repositorioProducto.encontrarProductosMasVendidos(restauranteId, PageRequest.of(0, 3));
    }

    @Override
    public List<Producto> encontrarLos3ProductosMenosVendidos(Long restauranteId) {
        return repositorioProducto.encontrarProductosMenosVendidos(restauranteId, PageRequest.of(0, 3));
    }

    public record MetricasRestaurante(
            Double totalVendidoHoy,
            Long cantidadPedidosHoy,
            List<VentaDiaria> ventasUltimos7Dias,
            List<ProductoMasVendido> topProductos) {
    }

    public record VentaDiaria(LocalDate fecha, Double total, Long cantidadPedidos) {
    }

    public record ProductoMasVendido(String nombreProducto, Long cantidadVendida) {
    }
}
