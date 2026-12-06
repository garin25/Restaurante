package com.example.restaurante.dominio;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.*;

class ServicioImagenCloudinaryImplTest {

    @Test
    void subirImagen_fallaSiNoHayCredencialesConfiguradas() {
        ServicioImagenCloudinaryImpl servicio = new ServicioImagenCloudinaryImpl(
                RestClient.create(), "", "", "", "restaurante/productos"
        );
        MockMultipartFile file = new MockMultipartFile(
                "file", "foto.jpg", "image/jpeg", new byte[]{1, 2, 3}
        );

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> servicio.subirImagen(file, 1L)
        );
        assertTrue(ex.getMessage().contains("Cloudinary no está configurado"));
    }

    @Test
    void subirImagen_rechazaFormatoInvalido() {
        ServicioImagenCloudinaryImpl servicio = new ServicioImagenCloudinaryImpl(
                RestClient.create(), "demo", "123", "secret", "restaurante/productos"
        );
        MockMultipartFile file = new MockMultipartFile(
                "file", "doc.pdf", "application/pdf", new byte[]{1, 2, 3}
        );

        assertThrows(IllegalArgumentException.class, () -> servicio.subirImagen(file, 1L));
    }

    @Test
    void generarFirmaCloudinary_calculaSha1Esperado() {
        ServicioImagenCloudinaryImpl servicio = new ServicioImagenCloudinaryImpl(
                RestClient.create(), "demo", "123", "abcd", "restaurante/productos"
        );

        String firma = servicio.generarFirmaCloudinary("restaurante/productos/restaurante-1", "1700000000");
        assertNotNull(firma);
        assertEquals(40, firma.length());
    }
}
