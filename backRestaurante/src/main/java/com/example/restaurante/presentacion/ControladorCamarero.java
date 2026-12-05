package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.*;
import com.example.restaurante.dto.PedidoEditDTO;
import com.example.restaurante.entidades.Pedido;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/camarero")
public class ControladorCamarero {

    @Autowired
    private ServicioCamarero servicioCamarero;
    @Autowired
    private ServicioLoginImpl servicioLogin;

    private Long getRestauranteId(Authentication authentication) {
        String username = authentication.getName();
        return servicioLogin.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"))
                .getRestaurante()
                .getId();
    }

    @PostMapping("/entregar/{pedidoId}")
    public ResponseEntity<?> entregarPedido(
            @PathVariable("pedidoId") Long pedidoId,
            Authentication authentication) {
        Long restauranteId = getRestauranteId(authentication);
        return ResponseEntity.ok(servicioCamarero.entregarPedido(pedidoId, restauranteId));
    }

    @PutMapping("/editar/pedido/{pedidoId}")
    public ResponseEntity<Pedido> editarPedido(
            @PathVariable Long pedidoId,
            @RequestBody @Valid PedidoEditDTO pedidoEditDTO,
            Authentication authentication) {
        Long restauranteId = getRestauranteId(authentication);
        Pedido pedidoActualizado = servicioCamarero.editarPedidoCompleto(pedidoId, pedidoEditDTO, restauranteId);
        return ResponseEntity.ok(pedidoActualizado);
    }
}
