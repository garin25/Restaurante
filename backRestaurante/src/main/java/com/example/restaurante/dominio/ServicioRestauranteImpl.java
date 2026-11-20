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
import org.jspecify.annotations.Nullable;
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
    private SimpMessagingTemplate messagingTemplate;

    public List<Producto> getPlatos(){
        List<Producto> productos = repositorioProducto.findAll();
        List<Producto>platosDisponibles = new ArrayList<>();
        boolean hayStock = false;
        for (Producto producto : productos){
            hayStock = hayStockPara(producto.getIngredientes());
            if(hayStock){
                platosDisponibles.add(producto);
            }else{
                System.out.println("El producto no tiene stock:" + producto.getNombre() + producto);
            }
        }
        return platosDisponibles;
    }

    @Transactional
   public Pedido hacerPedido(List<DetallePedido> pedidoFront, Usuario usuario) {
       Pedido pedido = new Pedido();
       pedido.setUsuario(usuario);
       pedido.setEstado(EstadoPedido.PENDIENTE);
        List<ProductoIngrediente> ingredientesParaDescontar = new ArrayList<>();

       for (DetallePedido productoPedido :pedidoFront){
           boolean hayStock = true;
           Producto producto = productoPedido.getProducto();
           hayStock = hayStockPara(producto.getIngredientes());
           ingredientesParaDescontar.addAll(producto.getIngredientes());
           if(!hayStock){
               throw new StockInsuficienteException();
           }
           productoPedido.setPedido(pedido);
       }

        descontarStock(ingredientesParaDescontar);

        pedido.setDetalles(pedidoFront);
        pedido.setPrecioFinal(calcularPrecioFinal(pedidoFront));

        Pedido pedidoGuardado = repositorioPedido.save(pedido);
        // Le enviamos el pedido en formato JSON al canal de la cocina
        messagingTemplate.convertAndSend("/topic/pedidos", pedidoGuardado);
        return pedido;
    }
    public double calcularPrecioFinal(List<DetallePedido> productos) {
        double precioFinal = 0.0;
        for (DetallePedido producto : productos) {
            precioFinal = precioFinal + producto.getSubtotal();
        }
        // sumar otros costos  (mesa ,cubiertos.. , etc)
        return precioFinal;
    }


    public boolean hayStockPara(List<ProductoIngrediente> ingredientes) {
        for (ProductoIngrediente ing : ingredientes) {
            Ingrediente ingrediente = ing.getIngrediente();
            // Si es null, o si el stock es menor a lo que necesito, corto y devuelvo false
            if (ingrediente == null || ingrediente.getStockActual() < ing.getCantidad()) {
                return false;
            }
        }
        return true;
    }
    public void descontarStock(List<ProductoIngrediente> ingredientes) {
        for (ProductoIngrediente ing : ingredientes) {
            Ingrediente ingrediente = ing.getIngrediente();
            ingrediente.setStockActual(ingrediente.getStockActual() - ing.getCantidad());
            repositorioIngrediente.save(ingrediente);
        }
    }

    public  Page<Pedido> obtenerTodosLosPedidos(Pageable pageable) {
        return repositorioPedido.findAll(pageable);
    }

    public Producto crearPlato(PlatoDTO plato) {
        List<ProductoIngrediente> ingredientes = new ArrayList<>();
        if(!plato.getIngredientes().isEmpty()) {
            for (IngredienteDTO ingredienteDTO : plato.getIngredientes()) {
                Ingrediente ingrediente = repositorioIngrediente.findById(ingredienteDTO.getIngredienteId()).orElseThrow(
                        () -> new RecursoNoEncontradoException("Ingrediente",ingredienteDTO.getIngredienteId())
                );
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

        return  repositorioProducto.save(productoNuevo);
    }

    public RecursosDTO getRecursos() {
        RecursosDTO recursosDTO = new RecursosDTO();

        // 1. ¡MIRA QUÉ LIMPIO QUEDA! Directo del Repositorio al DTO.
        List<DtoIngrediente> listaIngredientes = repositorioIngrediente.obtenerIngredientesOptimizados();
        recursosDTO.setIngredientes(listaIngredientes);

        // 2. Extraer el Enum
        List<String> listaTiposPlato = Arrays.stream(TipoPlato.values())
                .map(TipoPlato::name)
                .toList();
        recursosDTO.setTiposPlato(listaTiposPlato);

        // 2. Extraer el Enum
        List<String> listaTiposIngredientes = Arrays.stream(TipoIngrediente.values())
                .map(TipoIngrediente::name)
                .toList();
        recursosDTO.setTiposIngrediente(listaTiposIngredientes);

        return recursosDTO;
    }

    public Ingrediente crearIngrediente(CreateIngrediente ingrediente) {
        Ingrediente ingredienteNuevo = new Ingrediente();
        ingredienteNuevo.setNombre(ingrediente.getNombre());
        ingredienteNuevo.setTipo(ingrediente.getTipo());
        ingredienteNuevo.setStockActual(ingrediente.getStockActual());
        ingredienteNuevo.setStockMinimo(ingrediente.getStockMinimo());
        return  repositorioIngrediente.save(ingredienteNuevo);
    }

    public Optional<Producto> getProductoPorId(Long id) {
        return repositorioProducto.findById(id); // Fíjate que devolvemos el findById nativo
    }

    public Optional<Pedido> getPedidoPorId(Long id) {
        return repositorioPedido.findById(id);
    }

    @Transactional // Importante para operaciones de borrado
    public void eliminarPedido(Long id) {
        Pedido pedido = repositorioPedido.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Pedido",id));

        if (pedido.getEstado() != EstadoPedido.PENDIENTE) {
            throw new IllegalStateException("Para eliminar un pedido este debe estar en estado PENDIENTE");
        }

        repositorioPedido.delete(pedido);
    }

    @Override
    public List<Ingrediente> encontrarIngredientesParaReponer() {
        return repositorioIngrediente.encontrarIngredientesParaReponer();
    }

    @Override
    public List<Producto> encontrarLos3ProductosMasVendidos() {
        // Devuelve la página 0, con un tamaño máximo de 3 elementos
        List<Producto> top3 = repositorioProducto.encontrarProductosMasVendidos(PageRequest.of(0, 3));
        return  top3;
    }

    @Override
    public List<Producto> encontrarLos3ProductosMenosVendidos() {
        return repositorioProducto.encontrarProductosMenosVendidos(PageRequest.of(0, 3));
    }

}

