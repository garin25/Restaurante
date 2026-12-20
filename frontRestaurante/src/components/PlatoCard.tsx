import { Minus, Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react"
import type { Producto } from "../interfaces/producto.interface"
import { useAuth } from "../context/AuthContext"
import { optimizarImagenCloudinary } from "../utils/cloudinaryImage"


interface Props {
    plato: Producto;
    cantidad: number;
    onCantidadChange: (cantidad: number) => void;
    onEditar?: (producto: Producto) => void;
    onEliminar?: (producto: Producto) => void;
}

const PlatoCard = ({ plato, cantidad, onCantidadChange, onEditar, onEliminar }: Props) => {
    const { user } = useAuth();
    const esAdmin = user?.rolPrincipal === 'ROLE_ADMIN';

    return (
        <article className="flex w-full flex-row overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-shadow hover:shadow-md sm:flex-col">
            {plato.imagenUrl ? (
                <div className="order-2 self-stretch w-28 shrink-0 sm:order-1 sm:h-48 sm:w-full">
                    <img
                        className="h-full w-full object-cover"
                        src={optimizarImagenCloudinary(plato.imagenUrl)}
                        alt={plato.nombre}
                        loading="lazy"
                    />
                </div>
            ) : (
                <div className="order-2 self-stretch flex w-28 shrink-0 items-center justify-center bg-slate-100 text-slate-400 sm:order-1 sm:h-48 sm:w-full">
                    <UtensilsCrossed className="h-8 w-8" />
                </div>
            )}

            <div className="order-1 flex min-w-0 flex-1 flex-col p-3 sm:order-2 sm:p-5">
                <div className="mb-1 flex items-start justify-between gap-2 sm:mb-2">
                    <h2 className="line-clamp-2 text-base font-bold leading-tight text-slate-800 sm:text-lg md:font-semibold">
                        {plato.nombre}
                    </h2>
                    <span className="whitespace-nowrap text-sm font-extrabold text-orange-600 sm:text-base">
                        ${plato.precio}
                    </span>
                </div>

                <p className="mb-2 line-clamp-2 text-xs text-slate-500 sm:mb-4 sm:flex-grow sm:text-sm">
                    {plato.descripcion}
                </p>

                {esAdmin && (onEditar || onEliminar) && (
                    <div className="mb-2 flex gap-2 sm:mb-3">
                        {onEditar && (
                            <button
                                type="button"
                                aria-label={`Editar ${plato.nombre}`}
                                onClick={() => onEditar(plato)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                Editar
                            </button>
                        )}
                        {onEliminar && (
                            <button
                                type="button"
                                aria-label={`Eliminar ${plato.nombre}`}
                                onClick={() => onEliminar(plato)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Eliminar
                            </button>
                        )}
                    </div>
                )}

                {cantidad > 0 ? (
                    <div className="mt-auto flex w-full items-center justify-between gap-3 sm:pt-2">
                        <button
                            type="button"
                            aria-label={`Quitar una unidad de ${plato.nombre}`}
                            onClick={() => onCantidadChange(cantidad - 1)}
                            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100"
                        >
                            <Minus className="h-4 w-4" />
                        </button>
                        <span aria-live="polite" className="min-w-5 text-center font-bold text-slate-800">
                            {cantidad}
                        </span>
                        <button
                            type="button"
                            aria-label={`Agregar una unidad de ${plato.nombre}`}
                            onClick={() => onCantidadChange(cantidad + 1)}
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white transition-colors hover:bg-blue-700"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => onCantidadChange(1)}
                        className="mt-auto min-h-10 w-full rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-700 active:scale-[0.98] sm:mt-0"
                    >
                        + Agregar
                    </button>
                )}
            </div>
        </article>
    );
};

export default PlatoCard