package com.example.restaurante.dominio;

import com.example.restaurante.dto.ImagenUploadResponse;
import org.springframework.web.multipart.MultipartFile;

public interface ServicioImagen {
    ImagenUploadResponse subirImagen(MultipartFile archivo, Long restauranteId);
}
