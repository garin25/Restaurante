import type { Producto } from '../interfaces/producto.interface';

export interface GrupoCategoria {
    key: string;
    titulo: string;
    orden: number;
    productos: Producto[];
}

export function agruparProductosPorCategoria(productos: Producto[] | undefined): GrupoCategoria[] {
    if (!productos || productos.length === 0) {
        return [];
    }

    const grupos = new Map<string, GrupoCategoria>();

    for (const producto of productos) {
        const categoria = producto.categoria;
        const key = categoria ? `cat-${categoria.id}` : 'sin-categoria';
        const titulo = categoria ? categoria.nombre : 'Otros productos';
        const orden = categoria?.orden ?? Number.MAX_SAFE_INTEGER;

        const existente = grupos.get(key);
        if (existente) {
            existente.productos.push(producto);
        } else {
            grupos.set(key, {
                key,
                titulo,
                orden,
                productos: [producto],
            });
        }
    }

    return Array.from(grupos.values()).sort((a, b) => {
        if (a.orden !== b.orden) return a.orden - b.orden;
        return a.titulo.localeCompare(b.titulo);
    });
}
