package com.example.restaurante.entidades;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "producto_ingredientes") // Nombre de la tabla intermedia
@Data
public class ProductoIngrediente {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // ¿Cuánto de este ingrediente usa ESTE plato?
    private long cantidad;

    // Relación con el Ingrediente (Muchos platos usan este ingrediente)
    @ManyToOne
    @JoinColumn(name = "ingrediente_id")
    private Ingrediente ingrediente;

    // Relación inversa con el Plato (opcional aquí, pero necesaria en Plato)
    // Generalmente no necesitas navegar desde aquí hacia arriba, pero JPA lo pide a veces.
}