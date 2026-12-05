package com.example.restaurante.entidades;

import com.example.restaurante.entidades.enums.TipoPlato;
import jakarta.persistence.*;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Entity
@Data
public class Producto {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(nullable = false)
    private Long id;

    private String nombre;
    private String imagenUrl;
    private String descripcion;
    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "producto_id")
    private List<ProductoIngrediente> ingredientes = new ArrayList<>();
    private Double precio;
    private Double tiempoDeCoccion;
    @Enumerated(EnumType.STRING)
    private TipoPlato tipoPlato;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurante_id", nullable = true)
    private Restaurante restaurante;
}
