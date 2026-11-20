package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dominio.ServicioRestauranteImpl;
import com.example.restaurante.dto.*;
import com.example.restaurante.entidades.*;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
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

    @GetMapping("/platos")
    public ResponseEntity<?> getPlatos(){
        return ResponseEntity.ok(servicioRestaurante.getPlatos());
    }

    @GetMapping("/recursos")
    public ResponseEntity<?> getRecursos(){
        return ResponseEntity.ok(servicioRestaurante.getRecursos());
    }

    @PostMapping("/ingredientes")
    public ResponseEntity<?> crearIngrediente(@RequestBody @Valid CreateIngrediente ingrediente){
        System.out.println("CREANDO INGREDIENTE------------------------------");
        System.out.println("Tipo de Ingrediente:   " + ingrediente.getTipo());
        return ResponseEntity.ok(servicioRestaurante.crearIngrediente(ingrediente));
    }
    @PostMapping("/platos")
    public ResponseEntity<?> crearPlato(@RequestBody @Valid PlatoDTO plato){
        return ResponseEntity.ok(servicioRestaurante.crearPlato(plato));
    }

    @PostMapping("/pedido")
    public ResponseEntity<?> hacerPedido(@RequestBody @Valid PedidoDTO pedidoDTO, Authentication authentication){
        String username = authentication.getName();
        Usuario usuarioLogueado = servicioLogin.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        List<DetallePedido> pedido = new ArrayList<>();
        for(SendPedidoDTO productoCantidad : pedidoDTO.getProductoCantidad()){
            Producto producto = servicioRestaurante.getProductoPorId(productoCantidad.getIdProducto()).orElseThrow(
                    () -> new RuntimeException("Plato no encontrado")
            );
            DetallePedido detalle = new DetallePedido();
            detalle.setProducto(producto);
            detalle.setCantidad(productoCantidad.getCantidad());
            detalle.setSubtotal(detalle.getCantidad() * detalle.getProducto().getPrecio());
            pedido.add(detalle);
        }


        return ResponseEntity.ok(servicioRestaurante.hacerPedido(pedido,usuarioLogueado));
    }

    @GetMapping("/pedidos")
    public ResponseEntity<Page<Pedido>> obtenerPedidos(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        // Ordenamos por ID descendente para que los más nuevos salgan primero
        Pageable pageable = PageRequest.of(page, size, Sort.by("id").descending());

        // Devuelves la página desde tu servicio
        return ResponseEntity.ok(servicioRestaurante.obtenerTodosLosPedidos(pageable));
    }



    @DeleteMapping("/pedido/{id}")
    public ResponseEntity<Void> eliminarPedido(@PathVariable Long id){

        servicioRestaurante.eliminarPedido(id);

        // Si el código llega aquí sin lanzar excepciones, devolvemos 204 No Content
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/pedido/{id}")
    public ResponseEntity<?> getPedidoPorId(@PathVariable Long id){
        // Desempaquetamos el Optional. Si no existe, lanza el error y el Frontend se entera.
        Pedido pedido = servicioRestaurante.getPedidoPorId(id)
                .orElseThrow(() -> new RuntimeException("El pedido con ID " + id + " no existe"));

        return ResponseEntity.ok(pedido);
    }

    @GetMapping("/ingredientes/bajostock")
    public ResponseEntity<?> encontrarIngredientesParaReponer(){
        List<Ingrediente>ingredientes = servicioRestaurante.encontrarIngredientesParaReponer();

        return ResponseEntity.ok(ingredientes);
    }

    @GetMapping("/productos/masvendidos")
    public ResponseEntity<?> encontrarLos3ProductosMasVendidos(){
        List<Producto>productos = servicioRestaurante.encontrarLos3ProductosMasVendidos();

        return ResponseEntity.ok(productos);
    }

    @GetMapping("/productos/menosvendidos")
    public ResponseEntity<?> encontrarLos3ProductosMenosVendidos(){
        List<Producto>productos = servicioRestaurante.encontrarLos3ProductosMenosVendidos();

        return ResponseEntity.ok(productos);
    }
}
