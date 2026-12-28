package com.example.restaurante.entidades;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Locale;

@Entity
@Data
public class Restaurante {

    private static final String ALPHANUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombre;

    @Column(nullable = false, unique = true)
    private String slug; // Ej: "pizzeria-don-jose" (para armar la URL del QR)

    @Column(unique = true, nullable = false)
    private String codigoInvitacion;

    private String logoUrl;

    private String colorPrimario;

    private String colorSecundario;

    private String tipografia;

    private boolean activo = true;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean pagoAlPedir = false;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @Column(columnDefinition = "TEXT")
    private String mpAccessToken;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @Column(columnDefinition = "TEXT")
    private String mpRefreshToken;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private String mpUserId;

    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean mpConectado = false;

    @PrePersist
    protected void prePersist() {
        if (this.codigoInvitacion == null || this.codigoInvitacion.isBlank()) {
            this.codigoInvitacion = generarCodigoInvitacion(this.nombre);
        }
    }

    public static String generarCodigoInvitacion(String nombreRestaurante) {
        String limpio = Normalizer.normalize(nombreRestaurante == null ? "" : nombreRestaurante, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("\\s+", "")
                .replaceAll("[^A-Za-z]", "")
                .toUpperCase(Locale.ROOT);

        StringBuilder prefijo = new StringBuilder(limpio.length() >= 4 ? limpio.substring(0, 4) : limpio);
        while (prefijo.length() < 4) {
            prefijo.append('X');
        }

        StringBuilder sufijo = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
            sufijo.append(ALPHANUM.charAt(RANDOM.nextInt(ALPHANUM.length())));
        }

        return prefijo + "-" + sufijo;
    }
}
