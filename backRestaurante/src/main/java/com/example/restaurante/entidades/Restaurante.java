package com.example.restaurante.entidades;

import lombok.Data;
import jakarta.persistence.*;
@Entity
@Data
public class Restaurante {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombre;

    @Column(nullable = false, unique = true)
    private String slug; // Ej: "pizzeria-don-jose" (para armar la URL del QR)

    private boolean activo = true;

}