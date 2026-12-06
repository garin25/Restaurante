package com.example.restaurante.entidades;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "detalle_pedidos")
public class DetallePedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Byte cantidad;
    private Double subtotal;

    @Column(nullable = true, length = 500)
    private String observaciones;

    // Relación de vuelta hacia el Pedido (Muchos detalles pertenecen a UN pedido)
    @ManyToOne
    @JoinColumn(name = "pedido_id")
    @JsonBackReference
    private Pedido pedido;

    // Relación hacia el Producto (Muchos detalles pueden apuntar a UN mismo producto)
    @ManyToOne
    @JoinColumn(name = "producto_id")
    private Producto producto;

}