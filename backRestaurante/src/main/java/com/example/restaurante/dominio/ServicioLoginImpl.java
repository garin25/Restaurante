package com.example.restaurante.dominio;

import com.example.restaurante.config.JwtService;
import com.example.restaurante.dto.AuthResponse;
import com.example.restaurante.dto.LoginRequest;
import com.example.restaurante.dto.RegistroRequest;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioUsuario;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Set;

@Service
public class ServicioLoginImpl implements ServicioLogin {

    private final AuthenticationManager authenticationManager;
    private final RepositorioUsuario usuarioRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public ServicioLoginImpl(AuthenticationManager authenticationManager,
                       RepositorioUsuario usuarioRepository,
                       JwtService jwtService,
                       PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.usuarioRepository = usuarioRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    public AuthResponse login(LoginRequest request) {
        // 1. Autenticar (Spring Security)
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.username(), request.password())
        );

        // 2. Buscar usuario
        Usuario usuario = usuarioRepository.findByUsername(request.username())
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario", 0L)); // O una NotFoundException personalizada

        // 3. Generar Token y Rol
        String token = jwtService.getToken(usuario);
        String rolPrincipal = usuario.getRoles().iterator().next().name();

        return new AuthResponse(token, usuario.getUsername(), rolPrincipal);
    }

    @Transactional
    public AuthResponse registrar(RegistroRequest request) {
        // 1. Verificamos duplicados lanzando tu excepción global para un código 400 limpio
        if (usuarioRepository.findByUsername(request.username()).isPresent()) {
            throw new RuntimeException("El nombre de usuario '" + request.username() + "' ya está en uso.");
        }

        // 2. Crear y configurar usuario
        Usuario nuevoUsuario = new Usuario();
        nuevoUsuario.setUsername(request.username());
        nuevoUsuario.setPassword(passwordEncoder.encode(request.password()));
        nuevoUsuario.setRoles(Set.of(request.rol()));

        // 3. Guardar en BD
        usuarioRepository.save(nuevoUsuario);

        // 4. Generar Token
        String token = jwtService.getToken(nuevoUsuario);
        return new AuthResponse(token, nuevoUsuario.getUsername(), request.rol().name());
    }

    public Optional<Usuario> findByUsername(String username) {
        return usuarioRepository.findByUsername(username);
    }
}