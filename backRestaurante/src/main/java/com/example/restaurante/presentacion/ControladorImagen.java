package com.example.restaurante.presentacion;

import com.example.restaurante.dominio.ServicioImagen;
import com.example.restaurante.dominio.ServicioLoginImpl;
import com.example.restaurante.dto.ImagenUploadResponse;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/rest/imagenes")
public class ControladorImagen {

    private final ServicioImagen servicioImagen;
    private final ServicioLoginImpl servicioLogin;

    public ControladorImagen(ServicioImagen servicioImagen, ServicioLoginImpl servicioLogin) {
        this.servicioImagen = servicioImagen;
        this.servicioLogin = servicioLogin;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'GERENTE')")
    public ResponseEntity<ImagenUploadResponse> subirImagen(
            @RequestParam("file") MultipartFile file,
            Authentication authentication) {
        Long restauranteId = servicioLogin.findByUsername(authentication.getName())
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"))
                .getRestaurante()
                .getId();

        return ResponseEntity.ok(servicioImagen.subirImagen(file, restauranteId));
    }
}
