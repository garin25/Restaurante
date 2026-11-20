package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.*;
import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.Pedido;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/camarero")
public class ControladorCamarero {

    @Autowired
    private ServicioCocineroImpl servicioCocinero;
    @Autowired
    private ServicioCamarero servicioCamarero;
    @Autowired
    private ServicioRestauranteImpl servicioRestaurante;
    @Autowired
    private ServicioLoginImpl servicioLogin;


    @PostMapping("/entregar/{pedidoId}")
    public ResponseEntity<?> entregarPedido(@PathVariable("pedidoId") Long pedidoId) {
        return ResponseEntity.ok(servicioCamarero.entregarPedido(pedidoId));
    }

    @PutMapping("/editar/pedido/{pedidoId}")
    public ResponseEntity<Pedido> editarPedido(
            @PathVariable Long pedidoId,
            @RequestBody @Valid PedidoEditDTO pedidoEditDTO) {

        // Pasamos el trabajo al servicio
        Pedido pedidoActualizado = servicioCamarero.editarPedidoCompleto(pedidoId, pedidoEditDTO);

        return ResponseEntity.ok(pedidoActualizado);
    }

}
