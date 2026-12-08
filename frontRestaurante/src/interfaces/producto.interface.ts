export interface Categoria {
    id: number;
    nombre: string;
    descripcion?: string | null;
    orden: number;
    activa: boolean;
}

export interface IngredienteProducto {
    id: number;
    nombre: string;
}

export interface ProductoIngrediente {
    id: number;
    cantidad: number;
    ingrediente: IngredienteProducto;
}

export interface Producto {
    id: number;
    nombre: string;
    imagenUrl?: string;
    descripcion: string;
    ingredientes: ProductoIngrediente[];
    precio: number;
    tiempoDeCoccion: number;
    categoria: Categoria | null;
}
