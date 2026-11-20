package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioCocinero;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/api/cocinero")
public class ControladorCocinero {

    @Autowired
    private ServicioCocinero servicioCocinero;


    @PostMapping("/cocinar/{pedidoId}")
    public ResponseEntity<?> colocarPedidoEnCocina(@PathVariable("pedidoId") Long pedidoId) {
        return ResponseEntity.ok(servicioCocinero.colocarPedidoEnCocina(pedidoId));
    }

}
