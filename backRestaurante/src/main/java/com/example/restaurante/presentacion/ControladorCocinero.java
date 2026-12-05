package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioCocinero;
import com.example.restaurante.dominio.ServicioLoginImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/api/cocinero")
public class ControladorCocinero {

    @Autowired
    private ServicioCocinero servicioCocinero;
    @Autowired
    private ServicioLoginImpl servicioLogin;

    private Long getRestauranteId(Authentication authentication) {
        String username = authentication.getName();
        return servicioLogin.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"))
                .getRestaurante()
                .getId();
    }

    @PostMapping("/cocinar/{pedidoId}")
    public ResponseEntity<?> colocarPedidoEnCocina(
            @PathVariable("pedidoId") Long pedidoId,
            Authentication authentication) {
        Long restauranteId = getRestauranteId(authentication);
        return ResponseEntity.ok(servicioCocinero.colocarPedidoEnCocina(pedidoId, restauranteId));
    }
}
