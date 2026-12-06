package com.example.restaurante.dominio;

import com.example.restaurante.dto.ImagenUploadResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.Set;

@Service
public class ServicioImagenCloudinaryImpl implements ServicioImagen {

    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif"
    );

    private final RestClient restClient;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;
    private final String baseFolder;

    @Autowired
    public ServicioImagenCloudinaryImpl(
            @Value("${cloudinary.cloud-name:}") String cloudName,
            @Value("${cloudinary.api-key:}") String apiKey,
            @Value("${cloudinary.api-secret:}") String apiSecret,
            @Value("${cloudinary.folder:restaurante/productos}") String baseFolder) {
        this(RestClient.create(), cloudName, apiKey, apiSecret, baseFolder);
    }

    ServicioImagenCloudinaryImpl(
            RestClient restClient,
            String cloudName,
            String apiKey,
            String apiSecret,
            String baseFolder) {
        this.restClient = restClient;
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
        this.baseFolder = baseFolder;
    }

    @Override
    public ImagenUploadResponse subirImagen(MultipartFile archivo, Long restauranteId) {
        validarConfiguracion();
        validarArchivo(archivo);

        String folder = baseFolder + "/restaurante-" + restauranteId;
        String timestamp = String.valueOf(Instant.now().getEpochSecond());
        String signature = generarFirmaCloudinary(folder, timestamp);

        byte[] bytes;
        try {
            bytes = archivo.getBytes();
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo leer el archivo de imagen.", e);
        }

        String nombreArchivo = StringUtils.hasText(archivo.getOriginalFilename())
                ? archivo.getOriginalFilename()
                : "imagen.jpg";

        ByteArrayResource fileResource = new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return nombreArchivo;
            }
        };

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", fileResource);
        body.add("api_key", apiKey);
        body.add("timestamp", timestamp);
        body.add("folder", folder);
        body.add("signature", signature);

        String endpoint = "https://api.cloudinary.com/v1_1/" + cloudName.trim() + "/image/upload";

        try {
            Map<String, Object> respuesta = restClient.post()
                    .uri(endpoint)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (respuesta == null || respuesta.get("secure_url") == null) {
                throw new IllegalStateException("Cloudinary no devolvió una URL válida.");
            }

            String url = String.valueOf(respuesta.get("secure_url"));
            String publicId = respuesta.get("public_id") != null
                    ? String.valueOf(respuesta.get("public_id"))
                    : null;

            return new ImagenUploadResponse(url, publicId);
        } catch (RestClientException ex) {
            throw new IllegalStateException("Error al subir la imagen a Cloudinary: " + ex.getMessage(), ex);
        }
    }

    String generarFirmaCloudinary(String folder, String timestamp) {
        String payload = "folder=" + folder + "&timestamp=" + timestamp + apiSecret.trim();
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo SHA-1 no disponible.", e);
        }
    }

    private void validarConfiguracion() {
        if (!StringUtils.hasText(cloudName) || !StringUtils.hasText(apiKey) || !StringUtils.hasText(apiSecret)) {
            throw new IllegalStateException(
                    "Cloudinary no está configurado. Definí CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET."
            );
        }
    }

    private void validarArchivo(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new IllegalArgumentException("Debes seleccionar una imagen para subir.");
        }
        if (archivo.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("La imagen no puede superar los 5 MB.");
        }
        String contentType = archivo.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException("Formato no permitido. Solo se aceptan JPG, PNG, WEBP o GIF.");
        }
    }
}
