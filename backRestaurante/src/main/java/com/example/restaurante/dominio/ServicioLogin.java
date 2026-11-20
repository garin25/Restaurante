package com.example.restaurante.dominio;

import com.example.restaurante.dto.AuthResponse;
import com.example.restaurante.dto.LoginRequest;
import com.example.restaurante.dto.RegistroRequest;
import com.example.restaurante.entidades.Usuario;

import java.util.Optional;


public interface ServicioLogin {
    AuthResponse login(LoginRequest request);
    AuthResponse registrar(RegistroRequest request);

    Optional<Usuario> findByUsername(String username);

}
