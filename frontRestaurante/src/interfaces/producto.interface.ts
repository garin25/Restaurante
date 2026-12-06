export interface Categoria {
    id: number;
    nombre: string;
    descripcion?: string | null;
    orden: number;
    activa: boolean;
}

export interface Producto {
    id: number;
    nombre: string;
    imagenUrl?: string;
    descripcion: string;
    ingredientes: string[];
    precio: number;
    tiempoDeCoccion: number;
    categoria: Categoria | null;
}
