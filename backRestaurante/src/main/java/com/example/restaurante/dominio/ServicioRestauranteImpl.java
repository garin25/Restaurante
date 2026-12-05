package com.example.restaurante.dominio;


import com.example.restaurante.dto.*;
import com.example.restaurante.entidades.*;
import com.example.restaurante.entidades.enums.TipoIngrediente;
import com.example.restaurante.entidades.enums.TipoPlato;
import com.example.restaurante.entidades.estado.EstadoPedido;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.excepciones.StockInsuficienteException;
import com.example.restaurante.infraestructura.RepositorioIngrediente;
import com.example.restaurante.infraestructura.RepositorioPedido;
import com.example.restaurante.infraestructura.RepositorioProducto;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ServicioRestauranteImpl implements ServicioRestaurante {

    @Autowired
    private RepositorioIngrediente repositorioIngrediente;
    @Autowired
    private RepositorioProducto repositorioProducto;
    @Autowired
    private RepositorioPedido repositorioPedido;
    @Autowired
    private RepositorioRestaurante repositorioRestaurante;
    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Override
    public List<Producto> getPlatos(Long restauranteId) {
        List<Producto> productos = repositorioProducto.findByRestauranteId(restauranteId);
        List<Producto> platosDisponibles = new ArrayList<>();
        for (Producto producto : productos) {
            if (hayStockPara(producto.getIngredientes(), 1)) {
                platosDisponibles.add(producto);
            } else {
                System.out.println("El producto no tiene stock: " + producto.getNombre());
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
    @Transactional
    public Pedido hacerPedido(List<DetallePedido> pedidoFront, Usuario usuario, Restaurante restaurante) {
        Pedido pedido = new Pedido();
        pedido.setUsuario(usuario);
        pedido.setRestaurante(restaurante);
        pedido.setEstado(EstadoPedido.PENDIENTE);

        for (DetallePedido productoPedido : pedidoFront) {
            // 1. Traemos el producto gestionado desde la BBDD verificando que pertenezca al restaurante
            Producto producto = repositorioProducto
                    .findByIdAndRestauranteId(productoPedido.getProducto().getId(), restaurante.getId())
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto", productoPedido.getProducto().getId()));

            productoPedido.setProducto(producto);
            productoPedido.setPedido(pedido);

            // 2. Validamos stock multiplicando por la cantidad pedida
            if (!hayStockPara(producto.getIngredientes(), productoPedido.getCantidad())) {
                throw new StockInsuficienteException();
            }
        }

        // 3. Descontamos el stock real multiplicado por la cantidad de cada ítem
        for (DetallePedido productoPedido : pedidoFront) {
            descontarStock(productoPedido.getProducto().getIngredientes(), productoPedido.getCantidad());
        }

        pedido.setDetalles(pedidoFront);
        pedido.setPrecioFinal(calcularPrecioFinal(pedidoFront));

        Pedido pedidoGuardado = repositorioPedido.save(pedido);

        messagingTemplate.convertAndSend(
                "/topic/restaurante/" + restaurante.getId() + "/pedidos",
                pedidoGuardado
        );
        return pedidoGuardado;
    }

    @Override
    public boolean hayStockPara(List<ProductoIngrediente> ingredientes, int cantidadPlatos) {
        for (ProductoIngrediente ing : ingredientes) {
            Ingrediente ingrediente = ing.getIngrediente();
            long requerido = ing.getCantidad() * cantidadPlatos;
            if (ingrediente == null || ingrediente.getStockActual() < requerido) {
                return false;
            }
        }
        return true;
    }

    @Override
    public void descontarStock(List<ProductoIngrediente> ingredientes, int cantidadPlatos) {
        for (ProductoIngrediente ing : ingredientes) {
            Ingrediente ingrediente = ing.getIngrediente();
            long aDescontar = ing.getCantidad() * cantidadPlatos;
            ingrediente.setStockActual((int) (ingrediente.getStockActual() - aDescontar));
            repositorioIngrediente.save(ingrediente);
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

    @Override
    public Producto crearPlato(PlatoDTO plato, Restaurante restaurante) {
        List<ProductoIngrediente> ingredientes = new ArrayList<>();
        if (plato.getIngredientes() != null && !plato.getIngredientes().isEmpty()) {
            for (IngredienteDTO ingredienteDTO : plato.getIngredientes()) {
                // Verificamos que el ingrediente exista y pertenezca al mismo restaurante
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
        productoNuevo.setTipoPlato(plato.getTipoPlato());
        productoNuevo.setImagenUrl(plato.getImagenUrl());
        productoNuevo.setTiempoDeCoccion(plato.getTiempoDeCoccion());
        productoNuevo.setRestaurante(restaurante);

        return repositorioProducto.save(productoNuevo);
    }

    @Override
    public RecursosDTO getRecursos(Long restauranteId) {
        RecursosDTO recursosDTO = new RecursosDTO();

        List<DtoIngrediente> listaIngredientes = repositorioIngrediente.obtenerIngredientesOptimizados(restauranteId);
        recursosDTO.setIngredientes(listaIngredientes);

        List<String> listaTiposPlato = Arrays.stream(TipoPlato.values())
                .map(TipoPlato::name)
                .toList();
        recursosDTO.setTiposPlato(listaTiposPlato);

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

}

