import type { Categoria, Producto } from "./producto.interface";
import type { PersonalizacionRestaurante } from "./restaurante.interface";

export interface CartaPublicaResponse extends PersonalizacionRestaurante {
    nombreRestaurante: string;
    categorias: Categoria[];
    productos: Producto[];
    pagoAlPedir: boolean;
}

export interface ItemCarrito {
    producto: Producto;
    cantidad: number;
    observaciones: string;
}