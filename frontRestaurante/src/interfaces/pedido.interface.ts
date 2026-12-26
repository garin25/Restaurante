import type { DetallePedido } from "./detallePedido.interface";
/*private Long id;
    @Enumerated(EnumType.STRING)
    private EstadoPedido estado;
    //hace falta joins columns explicito?
    @ManyToOne
    private Usuario usuario;
    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<DetallePedido> detalles = new ArrayList<>();*/
export interface Pedido {
    id: number;
    estado: string;
    detalles: DetallePedido[];
    precioFinal: number;
    fecha: string;
    fechaEnCocina?: string | null;
    numeroMesa?: number | null;
    sesionMesaId?: string | null;
    cuentaSolicitada?: boolean;
    pagado?: boolean;
    minutosDemoraEstimada?: number;
    usuario?: {
        id?: number;
        username: string;
    };
}

export interface PedidoSeguimientoMesa {
    id: number;
    estado: string;
    fechaEnCocina?: string | null;
    minutosDemoraEstimada?: number;
    precioFinal?: number | null;
    cuentaSolicitada?: boolean;
    pagado: boolean;
    detalles: Array<{
        id: number;
        cantidad: number;
        nombreProducto: string;
        precioUnitario?: number | null;
        subtotal?: number | null;
    }>;
}

export interface ItemCuentaMesa {
    id: number;
    pedidoId: number;
    cantidad: number;
    nombreProducto: string;
    precioUnitario: number | null;
    subtotal: number | null;
}

export interface SolicitudCuentaEfectivo {
    tipo: 'SOLICITUD_CUENTA_EFECTIVO';
    restauranteId: number;
    numeroMesa: number;
    sesionMesaId: string;
    total: number;
    mensaje: string;
    timestamp: string;
}
/*public class DetallePedido {
@Id
@GeneratedValue(strategy = GenerationType.IDENTITY)
private Long id;

private Byte cantidad;
private Double subtotal;

// Relación de vuelta hacia el Pedido (Muchos detalles pertenecen a UN pedido)
@ManyToOne
@JoinColumn(name = "pedido_id")
private Pedido pedido;

// Relación hacia el Producto (Muchos detalles pueden apuntar a UN mismo producto)
@ManyToOne
@JoinColumn(name = "producto_id")
private Producto producto;

} */