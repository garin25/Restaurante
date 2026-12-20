import PlatoCard from './PlatoCard';
import type { Producto } from '../interfaces/producto.interface';

interface CategoriaPlatosProps {
    titulo: string;
    productos: Producto[];
    cantidadDe: (idProducto: number) => number;
    actualizarCantidad: (idProducto: number, cantidad: number) => void;
    onEditar : (producto: Producto) => void;
    onEliminar: (producto: Producto) => void;
}

const CategoriaPlatos = ({
    titulo,
    productos,
    cantidadDe,
    actualizarCantidad,
    onEditar,
    onEliminar
}: CategoriaPlatosProps) => {
    if (productos.length === 0) return null;

    return (
        <section aria-label={titulo}>
            <h2 className="mb-3 text-lg font-bold text-slate-800 md:font-semibold">{titulo}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {productos.map((producto) => (
                    <PlatoCard
                        key={producto.id}
                        plato={producto}
                        cantidad={cantidadDe(producto.id)}
                        onCantidadChange={(cantidad) => actualizarCantidad(producto.id, cantidad)}
                        onEditar={() => onEditar(producto)}
                        onEliminar={() => onEliminar(producto)}
                    />
                ))}
            </div>
        </section>
    );
};

export default CategoriaPlatos;
