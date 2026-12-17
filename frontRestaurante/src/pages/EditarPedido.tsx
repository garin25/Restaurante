import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/axiosConfig';
import FilterBar, { type FilterBarOption } from '../components/FilterBar';
import PlatoCard from '../components/PlatoCard';
import type { DetallePedido } from '../interfaces/detallePedido.interface';
import type { Pedido } from '../interfaces/pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../utils/errorMessage';
import { agruparProductosPorCategoria } from '../utils/productosPorCategoria';

type CambioCantidad =
    | React.ChangeEvent<HTMLInputElement>
    | { action: 'increment' | 'decrement' };

interface BorradorPedido {
    pedidoId: string;
    detalles: DetallePedido[];
}

export const EditarPedido = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const { id } = useParams();
    const pedidoId = id ?? '';
    const [borradorLocal, setBorradorLocal] = useState<BorradorPedido | null>(null);
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('TODAS');
    const [detalleAEliminar, setDetalleAEliminar] = useState<DetallePedido | null>(null);

    const {
        data: productos,
        isLoading: isLoadingProductos,
        isError: isErrorProductos,
    } = useQuery<Producto[]>({
        queryKey: ['platos', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get<Producto[]>('/api/rest/platos');
            return response.data;
        },
    });

    const {
        data: pedidoOriginal,
        isLoading,
        isError,
    } = useQuery<Pedido>({
        queryKey: ['pedido', user?.restauranteId, id],
        enabled: !!user?.restauranteId && !!id,
        queryFn: async () => {
            const response = await api.get<Pedido>(`/api/rest/pedido/${pedidoId}`);
            return response.data;
        },
    });

    const detallesBorrador = borradorLocal?.pedidoId === pedidoId
        ? borradorLocal.detalles
        : pedidoOriginal?.detalles ?? [];

    const actualizarBorrador = (
        actualizar: (detalles: DetallePedido[]) => DetallePedido[],
    ) => {
        if (!pedidoId) return;
        setBorradorLocal((actual) => ({
            pedidoId,
            detalles: actualizar(
                actual?.pedidoId === pedidoId
                    ? actual.detalles
                    : pedidoOriginal?.detalles ?? [],
            ),
        }));
    };

    const guardarCambios = async () => {
        const detallesFormateados = detallesBorrador.map((detalle) => {
            const esNuevo = detalle.id > 1000000;
            return {
                id: esNuevo ? null : detalle.id,
                idProducto: detalle.producto.id,
                cantidad: detalle.cantidad,
            };
        });

        try {
            await api.put(`/api/camarero/editar/pedido/${pedidoId}`, {
                detalles: detallesFormateados,
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['pedido', user?.restauranteId, id] }),
                queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] }),
            ]);
            toast.success('Pedido editado con éxito', {
                duration: 4000,
                icon: '✅',
            });
        } catch (error: unknown) {
            toast.error(extraerMensajeError(error, 'Error al editar el pedido'), {
                duration: 4000,
                icon: '❌',
            });
        }
    };

    const handleChangeCantidad = (cambio: CambioCantidad, detalleObjetivo: DetallePedido) => {
        const nuevaCantidad = 'action' in cambio
            ? detalleObjetivo.cantidad + (cambio.action === 'increment' ? 1 : -1)
            : Number(cambio.target.value);

        if (!Number.isSafeInteger(nuevaCantidad) || nuevaCantidad < 1) return;

        actualizarBorrador((detalles) => detalles.map((detalle) =>
            detalle.producto.id === detalleObjetivo.producto.id
                ? {
                    ...detalle,
                    cantidad: nuevaCantidad,
                    subtotal: nuevaCantidad * detalle.producto.precio,
                }
                : detalle,
        ));
        toast.success(`${detalleObjetivo.producto.nombre}: cantidad ${nuevaCantidad}`);
    };

    const eliminarProducto = (detalleObjetivo: DetallePedido) => {
        actualizarBorrador((detalles) =>
            detalles.filter((detalle) => detalle.producto.id !== detalleObjetivo.producto.id),
        );
        toast.success(`${detalleObjetivo.producto.nombre} eliminado`);
    };

    const agregarProducto = (idProducto: number) => {
        const producto = productos?.find((item) => item.id === idProducto);
        if (!producto) {
            toast.error('No se pudo encontrar el producto');
            return;
        }

        actualizarBorrador((detalles) => [
            ...detalles,
            {
                id: Date.now() + producto.id,
                cantidad: 1,
                subtotal: producto.precio,
                producto,
            },
        ]);
        toast.success(`${producto.nombre} agregado`);
    };

    const gruposPorCategoria = agruparProductosPorCategoria(productos);
    const opcionesFiltro: FilterBarOption<string>[] = [
        { id: 'TODAS', label: 'Todas' },
        ...gruposPorCategoria.map((grupo) => ({
            id: grupo.key,
            label: grupo.titulo,
        })),
    ];
    const productosDisponibles = productos?.filter((producto) =>
        !detallesBorrador.some((detalle) => detalle.producto.id === producto.id),
    ) ?? [];
    const productosFiltrados = categoriaSeleccionada === 'TODAS'
        ? productosDisponibles
        : productosDisponibles.filter((producto) => {
            const claveCategoria = producto.categoria
                ? `cat-${producto.categoria.id}`
                : 'sin-categoria';
            return claveCategoria === categoriaSeleccionada;
        });

    if (isLoading) {
        return <p className="p-4 text-sm font-semibold text-slate-600">Cargando pedido...</p>;
    }

    if (isError || !pedidoOriginal) {
        return (
            <p role="alert" className="m-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
                No se pudo cargar el pedido.
            </p>
        );
    }

    return (
        <div className="mx-auto w-full max-w-5xl space-y-6 px-3 pb-8 sm:px-4 md:pb-10">
            <header className="flex items-center gap-3">
                <Link
                    to="/pedidos"
                    className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                    ← Volver
                </Link>
                <h1 className="min-w-0 text-xl font-extrabold text-slate-800 sm:text-2xl">
                    Editar pedido <span className="text-blue-600">#{id}</span>
                </h1>
            </header>

            <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
                <h2 className="mb-3 text-lg font-bold text-slate-900">Productos del pedido</h2>

                {detallesBorrador.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                        El pedido no tiene productos.
                    </p>
                ) : (
                    <>
                        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 lg:hidden">
                            {detallesBorrador.map((detalle) => (
                                <div
                                    key={`${detalle.id}-${detalle.producto.id}`}
                                    className="flex items-center justify-between gap-2 px-3 py-3"
                                >
                                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
                                        {detalle.producto.nombre}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-1">
                                        <button
                                            type="button"
                                            aria-label={`Quitar una unidad de ${detalle.producto.nombre}`}
                                            onClick={() => handleChangeCantidad({ action: 'decrement' }, detalle)}
                                            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700"
                                        >
                                            -
                                        </button>
                                        <span aria-live="polite" className="w-6 text-center text-sm font-bold text-slate-800">
                                            {detalle.cantidad}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Agregar una unidad de ${detalle.producto.nombre}`}
                                            onClick={() => handleChangeCantidad({ action: 'increment' }, detalle)}
                                            className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 font-bold text-white"
                                        >
                                            +
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={`Eliminar ${detalle.producto.nombre} del pedido`}
                                            onClick={() => setDetalleAEliminar(detalle)}
                                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="hidden overflow-hidden rounded-xl border border-slate-200 lg:block">
                            <table className="w-full border-collapse text-left">
                                <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-600">
                                    <tr>
                                        <th className="px-4 py-3">Producto</th>
                                        <th className="px-4 py-3 text-center">Cantidad</th>
                                        <th className="px-4 py-3 text-right">Subtotal</th>
                                        <th className="px-4 py-3 text-center">Eliminar</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm text-slate-700">
                                    {detallesBorrador.map((detalle) => (
                                        <tr
                                            key={`${detalle.id}-${detalle.producto.id}`}
                                            className="border-t border-slate-200 hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 font-semibold text-slate-800">
                                                {detalle.producto.nombre}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        type="button"
                                                        aria-label={`Quitar una unidad de ${detalle.producto.nombre}`}
                                                        onClick={() => handleChangeCantidad({ action: 'decrement' }, detalle)}
                                                        className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
                                                    >
                                                        <Minus className="h-4 w-4" />
                                                    </button>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        aria-label={`Cantidad de ${detalle.producto.nombre}`}
                                                        value={detalle.cantidad}
                                                        onChange={(event) => handleChangeCantidad(event, detalle)}
                                                        className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center font-medium focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                                                    />
                                                    <button
                                                        type="button"
                                                        aria-label={`Agregar una unidad de ${detalle.producto.nombre}`}
                                                        onClick={() => handleChangeCantidad({ action: 'increment' }, detalle)}
                                                        className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200"
                                                    >
                                                        <Plus className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-bold text-slate-600">
                                                ${detalle.subtotal.toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    type="button"
                                                    aria-label={`Eliminar ${detalle.producto.nombre} del pedido`}
                                                    onClick={() => setDetalleAEliminar(detalle)}
                                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                <div className="mt-4 flex justify-end">
                    <button
                        type="button"
                        onClick={() => void guardarCambios()}
                        className="min-h-11 w-full rounded-xl bg-blue-600 px-6 py-2.5 font-bold text-white shadow-sm transition-colors hover:bg-blue-700 sm:w-auto"
                    >
                        Guardar Cambios
                    </button>
                </div>
            </section>

            <section className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Agregar productos</h2>
                {isLoadingProductos ? (
                    <p className="text-sm text-slate-500">Cargando productos...</p>
                ) : isErrorProductos ? (
                    <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                        No se pudieron cargar los productos.
                    </p>
                ) : (
                    <>
                        <FilterBar
                            ariaLabel="Filtrar productos por categoría"
                            options={opcionesFiltro}
                            selected={categoriaSeleccionada}
                            onSelect={setCategoriaSeleccionada}
                            className="-mx-3 mb-5 px-3 sm:-mx-4 sm:px-4"
                        />
                        {productosFiltrados.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                                No hay productos disponibles en esta categoría.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {productosFiltrados.map((producto) => (
                                    <PlatoCard
                                        key={producto.id}
                                        plato={producto}
                                        cantidad={0}
                                        onCantidadChange={(cantidad) => {
                                            if (cantidad > 0) agregarProducto(producto.id);
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </section>

            {detalleAEliminar && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setDetalleAEliminar(null);
                        }
                    }}
                >
                    <section
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="eliminar-detalle-title"
                        aria-describedby="eliminar-detalle-description"
                        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
                    >
                        <h2 id="eliminar-detalle-title" className="text-lg font-extrabold text-slate-900">
                            Eliminar producto
                        </h2>
                        <p id="eliminar-detalle-description" className="mt-2 text-sm text-slate-600">
                            ¿Querés eliminar <span className="font-bold text-slate-800">{detalleAEliminar.producto.nombre}</span> del pedido?
                        </p>
                        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                onClick={() => setDetalleAEliminar(null)}
                                className="min-h-11 w-full rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    eliminarProducto(detalleAEliminar);
                                    setDetalleAEliminar(null);
                                }}
                                className="min-h-11 w-full rounded-xl bg-red-600 px-4 font-bold text-white transition-colors hover:bg-red-700 sm:w-auto"
                            >
                                Eliminar
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};
