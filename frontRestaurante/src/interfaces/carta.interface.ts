import type { Categoria, Producto } from "./producto.interface";

export interface CartaPublicaResponse {
    nombreRestaurante: string;
    categorias: Categoria[];
    productos: Producto[];
}

export interface ItemCarrito {
    producto: Producto;
    cantidad: number;
    observaciones: string;
}