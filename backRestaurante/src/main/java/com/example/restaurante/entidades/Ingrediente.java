package com.example.restaurante.entidades;

import com.example.restaurante.entidades.enums.TipoIngrediente;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import lombok.Data;

@Entity
@Data
public class Ingrediente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nombre;
    @Enumerated(EnumType.STRING)
    private TipoIngrediente tipo;
    @Column(name = "stock_minimo", nullable = false)
    private long stockMinimo;
    private long stockActual;
    @Max(value = 100, message = "El porcentaje no puede ser mayor a 100")
    private byte porcentajeDisponibleUltimaUnidad = 100; // por defecto 100 =  lleno

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurante_id", nullable = true)
    private Restaurante restaurante;
}
