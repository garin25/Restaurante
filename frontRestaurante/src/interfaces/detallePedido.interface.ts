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

import type { Producto } from "./producto.interface";


export interface DetallePedido {
    id: number;
    cantidad: number;
    subtotal: number;
    producto: Producto;
}

export interface DetalleEditarPayload {
    id: number | null;
    idProducto: number;
    cantidad: number;
}