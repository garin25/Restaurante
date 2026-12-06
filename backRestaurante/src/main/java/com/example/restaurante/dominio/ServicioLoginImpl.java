package com.example.restaurante.dominio;

import com.example.restaurante.config.JwtService;
import com.example.restaurante.dto.AuthResponse;
import com.example.restaurante.dto.LoginRequest;
import com.example.restaurante.dto.RegistroRequest;
import com.example.restaurante.entidades.Restaurante;
import com.example.restaurante.entidades.Usuario;
import com.example.restaurante.entidades.enums.RolNombre;
import com.example.restaurante.excepciones.RecursoNoEncontradoException;
import com.example.restaurante.infraestructura.RepositorioRestaurante;
import com.example.restaurante.infraestructura.RepositorioUsuario;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Service
public class ServicioLoginImpl implements ServicioLogin {

    private final AuthenticationManager authenticationManager;
    private final RepositorioUsuario usuarioRepository;
    private final RepositorioRestaurante repositorioRestaurante;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    public ServicioLoginImpl(AuthenticationManager authenticationManager,
                             RepositorioUsuario usuarioRepository,
                             RepositorioRestaurante repositorioRestaurante,
                             JwtService jwtService,
                             PasswordEncoder passwordEncoder) {
        this.authenticationManager = authenticationManager;
        this.usuarioRepository = usuarioRepository;
        this.repositorioRestaurante = repositorioRestaurante;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.username(), request.password())
        );

        Usuario usuario = usuarioRepository.findByUsername(request.username())
                .orElseThrow(() -> new RecursoNoEncontradoException("Usuario", 0L));

        String token = jwtService.getToken(usuario);
        String rolPrincipal = usuario.getRoles().iterator().next().name();

        return new AuthResponse(token, usuario.getUsername(), rolPrincipal);
    }

    @Override
    @Transactional
    public AuthResponse registrar(RegistroRequest request) {
        String username = request.username().trim();
        if (usuarioRepository.findByUsername(username).isPresent()) {
            throw new IllegalStateException("El nombre de usuario '" + username + "' ya está en uso.");
        }

        String modo = request.modoRegistro().trim().toUpperCase(Locale.ROOT);
        Restaurante restaurante;
        RolNombre rolAsignado;

        if ("CREAR_RESTAURANTE".equals(modo)) {
            if (!StringUtils.hasText(request.nombreRestaurante())) {
                throw new IllegalArgumentException("El nombre del restaurante es obligatorio.");
            }
            String nombreRestaurante = request.nombreRestaurante().trim();

            Restaurante nuevoRestaurante = new Restaurante();
            nuevoRestaurante.setNombre(nombreRestaurante);
            nuevoRestaurante.setSlug(generarSlugUnico(nombreRestaurante));
            nuevoRestaurante.setCodigoInvitacion(generarCodigoInvitacionUnico(nombreRestaurante));
            nuevoRestaurante.setActivo(true);

            restaurante = repositorioRestaurante.save(nuevoRestaurante);
            rolAsignado = RolNombre.ROLE_ADMIN;
        } else if ("UNIRSE_EQUIPO".equals(modo)) {
            if (!StringUtils.hasText(request.codigoInvitacion())) {
                throw new IllegalArgumentException("El código de invitación es obligatorio.");
            }

            String codigo = request.codigoInvitacion().trim();
            restaurante = repositorioRestaurante.findByCodigoInvitacionIgnoreCase(codigo)
                    .orElseThrow(() -> new IllegalArgumentException(
                            "No existe ningún restaurante con el código de invitación '" + codigo + "'."
                    ));

            rolAsignado = validarRolEquipo(request.rol());
        } else {
            throw new IllegalArgumentException("Modo de registro inválido. Usá CREAR_RESTAURANTE o UNIRSE_EQUIPO.");
        }

        Usuario nuevoUsuario = new Usuario();
        nuevoUsuario.setUsername(username);
        nuevoUsuario.setPassword(passwordEncoder.encode(request.password()));
        nuevoUsuario.setRoles(Set.of(rolAsignado));
        nuevoUsuario.setRestaurante(restaurante);

        usuarioRepository.save(nuevoUsuario);

        String token = jwtService.getToken(nuevoUsuario);
        return new AuthResponse(token, nuevoUsuario.getUsername(), rolAsignado.name());
    }

    @Override
    public Optional<Usuario> findByUsername(String username) {
        return usuarioRepository.findByUsername(username);
    }

    private RolNombre validarRolEquipo(String rolSolicitado) {
        if (!StringUtils.hasText(rolSolicitado)) {
            throw new IllegalArgumentException("Debés seleccionar un rol válido (ROLE_CAMARERO o ROLE_COCINERO).");
        }
        try {
            RolNombre rol = RolNombre.valueOf(rolSolicitado.trim().toUpperCase(Locale.ROOT));
            if (rol != RolNombre.ROLE_CAMARERO && rol != RolNombre.ROLE_COCINERO) {
                throw new IllegalArgumentException("Rol no permitido para unirse al equipo. Solo ROLE_CAMARERO o ROLE_COCINERO.");
            }
            return rol;
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Rol inválido. Solo podés registrarte como ROLE_CAMARERO o ROLE_COCINERO.");
        }
    }

    private String generarSlugUnico(String nombreRestaurante) {
        String base = Normalizer.normalize(nombreRestaurante, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");

        if (base.isBlank()) {
            base = "restaurante";
        }

        String candidato = base;
        int contador = 2;
        while (repositorioRestaurante.findBySlug(candidato).isPresent()) {
            candidato = base + "-" + contador++;
        }
        return candidato;
    }

    private String generarCodigoInvitacionUnico(String nombreRestaurante) {
        String candidato;
        do {
            candidato = Restaurante.generarCodigoInvitacion(nombreRestaurante);
        } while (repositorioRestaurante.findByCodigoInvitacionIgnoreCase(candidato).isPresent());
        return candidato;
    }
}
