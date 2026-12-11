import { useState } from "react"
import { Pencil, Trash2 } from "lucide-react"
import type { Producto } from "../interfaces/producto.interface"
import type { SendPedido } from "../interfaces/send.pedido.interface"
import { useAuth } from "../context/AuthContext"
import { optimizarImagenCloudinary } from "../utils/cloudinaryImage"

export const EVENTO_EDITAR_PRODUCTO = 'restaurante:editar-producto';
export const EVENTO_ELIMINAR_PRODUCTO = 'restaurante:eliminar-producto';

interface Props {
    plato: Producto,
    haciendoPedido: boolean,
    agregandoAlPedido: boolean,
    agregarProducto: (producto: SendPedido) => void
}
const PlatoCard = ({ plato, haciendoPedido, agregandoAlPedido, agregarProducto }: Props) => {
    const { user } = useAuth();
    const [mostrarInput, setMostrarInput] = useState(false);
    const [cantidad, setCantidad] = useState<number>(1);
    const esAdmin = user?.rolPrincipal === 'ROLE_ADMIN';

    const handleCantidad = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Update the state with the new value from the input field
        setCantidad(Number(e.target.value));
    };

    const agregarProductoyCerrarInput = (producto: SendPedido) => {
        agregarProducto(producto);
        setMostrarInput(false);
    }
    return (
        <>
            <div className="w-72 bg-white border border-slate-100 rounded-2xl shadow-md hover:shadow-lg transition-all duration-300 overflow-hidden relative flex flex-col group">

                {/* CHECKBOX FLOTANTE: Aparece sobre la imagen arriba a la derecha */}
                {(haciendoPedido||agregandoAlPedido) && (
                    <div className="absolute top-3 right-3 z-10 bg-white/90 p-1.5 rounded-full shadow-sm backdrop-blur-sm">
                        <input
                            type="checkbox"
                            className="w-5 h-5 accent-blue-600 cursor-pointer"
                            onClick={() => setMostrarInput(true)}
                        />
                    </div>
                )}

                {/* IMAGEN PERFECTA: Altura fija y object-cover para que no se deforme */}
                <img
                    className="w-full h-48 object-cover"
                    src={optimizarImagenCloudinary(plato.imagenUrl)}
                    alt={plato.nombre}
                />

                {/* CONTENEDOR DE LA INFORMACIÓN (crece para ocupar el espacio restante) */}
                <div className="p-5 flex flex-col flex-grow">

                    {/* Título y Precio en la misma línea */}
                    <div className="flex justify-between items-start mb-2 gap-2">
                        <h2 className="text-lg font-bold text-slate-800 line-clamp-2 leading-tight">
                            {plato.nombre}
                        </h2>
                        <span className="text-lg font-extrabold text-blue-600 whitespace-nowrap">
                            ${plato.precio}
                        </span>
                    </div>

                    {/* Descripción cortada a 2 líneas si es muy larga */}
                    <p className="text-sm text-slate-500 mb-4 line-clamp-2 flex-grow">
                        {plato.descripcion}
                    </p>

                    {esAdmin && (
                        <div className="flex gap-2 mb-3">
                            <button
                                type="button"
                                aria-label={`Editar ${plato.nombre}`}
                                onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_EDITAR_PRODUCTO, { detail: plato }))}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                            >
                                <Pencil className="h-3.5 w-3.5" />
                                Editar
                            </button>
                            <button
                                type="button"
                                aria-label={`Eliminar ${plato.nombre}`}
                                onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_ELIMINAR_PRODUCTO, { detail: plato.id }))}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Eliminar
                            </button>
                        </div>
                    )}

                    {/* ZONA DE INPUT Y BOTÓN (Aparece cuando mostrarInput es true) */}
                    {mostrarInput && (
                        <div className="flex gap-2 items-center mt-auto pt-3 border-t border-slate-100">
                            <input
                                value={cantidad}
                                type="number"
                                min="1"
                                placeholder="Cant."
                                onChange={handleCantidad}
                                className="w-20 border border-slate-300 rounded-xl px-2 py-2 text-center text-sm font-semibold text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                            />
                            <button
                                className="flex-grow bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-2 px-4 rounded-xl shadow-sm hover:shadow transition-all active:scale-95 flex justify-center items-center"
                                onClick={() => agregarProductoyCerrarInput({ idProducto: plato.id, cantidad })}
                            >
                                Agregar
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}

export default PlatoCard