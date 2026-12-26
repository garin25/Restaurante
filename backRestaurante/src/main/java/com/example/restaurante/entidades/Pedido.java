package com.example.restaurante.entidades;

import com.example.restaurante.entidades.estado.EstadoPedido;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Data
public class Pedido {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    private EstadoPedido estado;
    @ManyToOne
    @JoinColumn(name = "usuario_id", nullable = true)
    private Usuario usuario;
    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, fetch = FetchType.EAGER,orphanRemoval = true) // Agregamos EAGER para probar
    @JsonManagedReference
    private List<DetallePedido> detalles = new ArrayList<>();
    private LocalDateTime fecha;
    @Column(nullable = true)
    private LocalDateTime fechaEnCocina;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "restaurante_id", nullable = true)
    private Restaurante restaurante;

    @Column(nullable = true)
    private Integer numeroMesa;

    @Column(nullable = true)
    private String sesionMesaId;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean cuentaSolicitada = false;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean pagado = false;

    @Column(nullable = true)
    private Integer minutosDemoraEstimada = 15;


    @PrePersist
    protected void onCreate() {
        this.fecha = LocalDateTime.now();
        if (this.minutosDemoraEstimada == null) {
            this.minutosDemoraEstimada = 15;
        }
    }

    // Métodos helper (muy recomendados para mantener sincronizadas las relaciones)
    public void addDetalle(DetallePedido detalle) {
        detalles.add(detalle);
        detalle.setPedido(this);
    }

    public void removeDetalle(DetallePedido detalle) {
        detalles.remove(detalle);
        detalle.setPedido(null);
    }

    private Double precioFinal;

    public Pedido(){
       this.estado = EstadoPedido.PENDIENTE;
    }

    public void avanzarPaso() {
        estado.siguiente(this);
    }


}
