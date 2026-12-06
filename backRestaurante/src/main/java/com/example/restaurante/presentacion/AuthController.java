package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioLogin;
import com.example.restaurante.dto.AuthResponse;
import com.example.restaurante.dto.LoginRequest;
import com.example.restaurante.dto.RegistroRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final ServicioLogin servicioLogin;

    public AuthController(ServicioLogin servicioLogin) {
        this.servicioLogin = servicioLogin;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        return ResponseEntity.ok(servicioLogin.login(request));
    }

    @PostMapping({"/register", "/registro"})
    public ResponseEntity<AuthResponse> registrar(@RequestBody @Valid RegistroRequest request) {
        return ResponseEntity.ok(servicioLogin.registrar(request));
    }
}
