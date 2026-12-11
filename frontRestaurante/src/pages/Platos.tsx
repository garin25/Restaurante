import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { api } from '../api/axiosConfig';
import { useSearchParams } from 'react-router-dom';
import type { SendPedido } from '../interfaces/send.pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import { EVENTO_EDITAR_PRODUCTO, EVENTO_ELIMINAR_PRODUCTO } from '../components/PlatoCard';
import CategoriaPlatos from '../components/CategoriaPlatos';
import FormPlato from '../components/FormPlato';
import { useAuth } from '../context/AuthContext';
import { agruparProductosPorCategoria } from '../utils/productosPorCategoria';
import { extraerMensajeError } from '../utils/errorMessage';
import { consultaPlatos } from '../api/consultas';
import PlatoCardSkeleton from '../components/PlatoCardSkeleton';
import toast from 'react-hot-toast';

const Platos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [idPlatosSeleccionados, setIdPlatosSeleccionados] = useState<SendPedido[]>([]);
    const [productoAEditar, setProductoAEditar] = useState<Producto | null>(null);
    const [mostrarFormularioPlato, setMostrarFormularioPlato] = useState(false);
    const [productoAEliminar, setProductoAEliminar] = useState<Producto | null>(null);
    const [mostrarPedido, setMostrarPedido] = useState(false);
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('TODAS');
    const [searchParams] = useSearchParams();

    const slug = searchParams.get('slug');
    const tenantKey = user?.restauranteId ?? slug;

    const endpoint = user?.restauranteId
        ? '/api/rest/platos'
        : `/api/rest/public/menu/${slug}`;
    const { data, isLoading } = useQuery(consultaPlatos(tenantKey ?? null, endpoint));

    const eliminarProductoMutation = useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/api/rest/productos/${id}`);
        },
        onSuccess: (_, idEliminado) => {
            if (productoAEditar?.id === idEliminado) {
                setProductoAEditar(null);
            }
            setProductoAEliminar(null);
            queryClient.invalidateQueries({ queryKey: ['platos', tenantKey] });
            toast.success('Producto eliminado');
        },
        onError: (error: unknown) => {
            console.error('Error al eliminar producto:', error);
            toast.error(extraerMensajeError(error, 'No se pudo eliminar el producto'));
        },
    });
    const eliminarProducto = eliminarProductoMutation.mutate;

    const cerrarFormularioPlato = () => {
        setMostrarFormularioPlato(false);
        setProductoAEditar(null);
    };

    const abrirFormularioNuevo = () => {
        setProductoAEditar(null);
        setMostrarFormularioPlato(true);
        document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    useEffect(() => {
        const handleEditar = (event: Event) => {
            const producto = (event as CustomEvent<Producto>).detail;
            setProductoAEditar(producto);
            setMostrarFormularioPlato(true);
            document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        const handleEliminar = (event: Event) => {
            setProductoAEliminar((event as CustomEvent<Producto>).detail);
        };

        window.addEventListener(EVENTO_EDITAR_PRODUCTO, handleEditar);
        window.addEventListener(EVENTO_ELIMINAR_PRODUCTO, handleEliminar);
        return () => {
            window.removeEventListener(EVENTO_EDITAR_PRODUCTO, handleEditar);
            window.removeEventListener(EVENTO_ELIMINAR_PRODUCTO, handleEliminar);
        };
    }, []);

    const mutationConfirmarPedido = useMutation({
        mutationFn: async () => {
            const response = await api.post('/api/rest/pedido', {
                productoCantidad: idPlatosSeleccionados,
            });
            return response.data;
        },
        onSuccess: () => {
            setIdPlatosSeleccionados([]);
            setMostrarPedido(false);
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            queryClient.invalidateQueries({ queryKey: ['platos', tenantKey] });
            toast.success('¡Pedido enviado con éxito!');
        },
        onError: (error: unknown) => {
            console.error('Error al confirmar:', error);
            toast.error(extraerMensajeError(error, 'No se pudo confirmar el pedido'));
        },
    });

    const actualizarCantidad = (idProducto: number, cantidad: number) => {
        setIdPlatosSeleccionados((prev) => {
            const existente = prev.find((item) => item.idProducto === idProducto);
            if (cantidad <= 0) {
                return prev.filter((item) => item.idProducto !== idProducto);
            }
            if (existente) {
                return prev.map((item) =>
                    item.idProducto === idProducto ? { ...item, cantidad } : item
                );
            }
            return [...prev, { idProducto, cantidad }];
        });
    };

    const cancelarPedido = () => {
        setIdPlatosSeleccionados([]);
        setMostrarPedido(false);
    };

    const cantidadDe = (idProducto: number) =>
        idPlatosSeleccionados.find((item) => item.idProducto === idProducto)?.cantidad ?? 0;
    const nombreDe = (idProducto: number) =>
        data?.find((producto: Producto) => producto.id === idProducto)?.nombre ?? 'Producto';
    const precioDe = (idProducto: number) =>
        data?.find((producto: Producto) => producto.id === idProducto)?.precio ?? 0;
    const totalItems = idPlatosSeleccionados.reduce((total, item) => total + item.cantidad, 0);
    const totalPrecio = idPlatosSeleccionados.reduce(
        (total, item) => total + precioDe(item.idProducto) * item.cantidad,
        0
    );

    const gruposPorCategoria = agruparProductosPorCategoria(data);
    const gruposFiltrados = categoriaSeleccionada === 'TODAS'
        ? gruposPorCategoria
        : gruposPorCategoria.filter((grupo) => grupo.key === categoriaSeleccionada);

    return (
        <div className="w-full min-w-0 pb-24 md:-mt-8 md:pt-8">
            {mostrarFormularioPlato ? (
                <section className="mx-auto max-w-3xl">
                    <button
                        type="button"
                        onClick={cerrarFormularioPlato}
                        className="mb-4 inline-flex min-h-11 items-center rounded-xl px-3 font-semibold text-slate-700 transition-colors hover:bg-slate-200"
                    >
                        ← Volver al menú
                    </button>
                    <FormPlato
                        productoAEditar={productoAEditar}
                        onCancelEdit={cerrarFormularioPlato}
                    />
                </section>
            ) : (
                <>
                    <header className="flex items-start justify-between gap-3 px-1 pb-4 pt-1 sm:px-2">
                        <div>
                            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">Nuestro menú</h1>
                            <p className="mt-1 text-sm text-slate-500">Elegí tus platos para armar el pedido.</p>
                        </div>
                        {user?.rolPrincipal === 'ROLE_ADMIN' && (
                            <button
                                type="button"
                                onClick={abrirFormularioNuevo}
                                className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-blue-600 px-3 text-sm font-bold text-white transition-colors hover:bg-blue-700 sm:px-4"
                            >
                                Nuevo Producto
                            </button>
                        )}
                    </header>

                    <nav
                        aria-label="Filtrar por categoría"
                        className="sticky top-14 z-30 -mx-3 mb-5 flex gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2.5 md:-mx-8 md:top-0 md:px-8"
                    >
                        <button
                            type="button"
                            onClick={() => setCategoriaSeleccionada('TODAS')}
                            aria-pressed={categoriaSeleccionada === 'TODAS'}
                            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                                categoriaSeleccionada === 'TODAS'
                                    ? 'bg-slate-900 text-white'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Todas
                        </button>
                        {gruposPorCategoria.map((grupo) => (
                            <button
                                key={grupo.key}
                                type="button"
                                onClick={() => setCategoriaSeleccionada(grupo.key)}
                                aria-pressed={categoriaSeleccionada === grupo.key}
                                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                                    categoriaSeleccionada === grupo.key
                                        ? 'bg-slate-900 text-white'
                                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                {grupo.titulo}
                            </button>
                        ))}
                    </nav>

                    {isLoading && (
                        <section aria-label="Cargando menú" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {[0, 1, 2].map((item) => <PlatoCardSkeleton key={item} />)}
                        </section>
                    )}

                    {!isLoading && gruposFiltrados.length === 0 && (
                        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                            No hay platos en esta categoría.
                        </p>
                    )}

                    <div className="space-y-8">
                        {gruposFiltrados.map((grupo) => (
                            <CategoriaPlatos
                                key={grupo.key}
                                titulo={grupo.titulo}
                                productos={grupo.productos}
                                cantidadDe={cantidadDe}
                                actualizarCantidad={actualizarCantidad}
                            />
                        ))}
                    </div>
                </>
            )}

            {totalItems > 0 && !mostrarFormularioPlato && (
                <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:left-64">
                    <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-500">
                                {totalItems} {totalItems === 1 ? 'plato' : 'platos'}
                            </p>
                            <p className="text-lg font-extrabold text-slate-900">${totalPrecio.toFixed(2)}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMostrarPedido(true)}
                            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white transition-colors hover:bg-blue-700 sm:flex-none sm:px-6 sm:text-sm"
                        >
                            <ShoppingBag className="h-5 w-5" />
                            Ver Pedido ({totalItems}) · ${totalPrecio.toFixed(2)}
                        </button>
                    </div>
                </div>
            )}

            {productoAEliminar && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
                    onMouseDown={(event) => {
                        if (
                            event.target === event.currentTarget
                            && !eliminarProductoMutation.isPending
                        ) {
                            setProductoAEliminar(null);
                        }
                    }}
                >
                    <section
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="eliminar-producto-title"
                        aria-describedby="eliminar-producto-description"
                        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
                    >
                        <h2 id="eliminar-producto-title" className="text-lg font-extrabold text-slate-900">
                            Eliminar producto
                        </h2>
                        <p id="eliminar-producto-description" className="mt-2 text-sm text-slate-600">
                            ¿Querés eliminar <span className="font-bold text-slate-800">{productoAEliminar.nombre}</span>?
                        </p>
                        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                            <button
                                type="button"
                                disabled={eliminarProductoMutation.isPending}
                                onClick={() => setProductoAEliminar(null)}
                                className="min-h-11 w-full rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={eliminarProductoMutation.isPending}
                                onClick={() => eliminarProducto(productoAEliminar.id)}
                                className="min-h-11 w-full rounded-xl bg-red-600 px-4 font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-red-300 sm:w-auto"
                            >
                                {eliminarProductoMutation.isPending ? 'Eliminando...' : 'Eliminar producto'}
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {mostrarPedido && totalItems > 0 && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 sm:items-center sm:p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setMostrarPedido(false);
                    }}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="pedido-title"
                        className="drawer-slide-up flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                            <div>
                                <h2 id="pedido-title" className="text-xl font-extrabold text-slate-900">
                                    Tu pedido
                                </h2>
                                <p className="text-sm text-slate-500">{totalItems} platos seleccionados</p>
                            </div>
                            <button
                                type="button"
                                aria-label="Cerrar pedido"
                                onClick={() => setMostrarPedido(false)}
                                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto py-4">
                            {idPlatosSeleccionados.map((item) => (
                                <div
                                    key={item.idProducto}
                                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate font-bold text-slate-800">{nombreDe(item.idProducto)}</p>
                                        <p className="text-sm text-slate-500">
                                            ${(precioDe(item.idProducto) * item.cantidad).toFixed(2)}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <button
                                            type="button"
                                            aria-label={`Quitar una unidad de ${nombreDe(item.idProducto)}`}
                                            onClick={() => actualizarCantidad(item.idProducto, item.cantidad - 1)}
                                            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"
                                        >
                                            <Minus className="h-4 w-4" />
                                        </button>
                                        <span className="w-5 text-center font-bold">{item.cantidad}</span>
                                        <button
                                            type="button"
                                            aria-label={`Agregar una unidad de ${nombreDe(item.idProducto)}`}
                                            onClick={() => actualizarCantidad(item.idProducto, item.cantidad + 1)}
                                            className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700"
                                        >
                                            <Plus className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="space-y-3 border-t border-slate-200 pt-4">
                            <div className="flex items-center justify-between font-extrabold text-slate-900">
                                <span>Total</span>
                                <span>${totalPrecio.toFixed(2)}</span>
                            </div>
                            <button
                                type="button"
                                disabled={mutationConfirmarPedido.isPending}
                                onClick={() => mutationConfirmarPedido.mutate()}
                                className="min-h-12 w-full rounded-xl bg-blue-600 px-4 font-bold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                            >
                                {mutationConfirmarPedido.isPending ? 'Enviando pedido...' : 'Confirmar Pedido'}
                            </button>
                            <button
                                type="button"
                                disabled={mutationConfirmarPedido.isPending}
                                onClick={cancelarPedido}
                                className="min-h-11 w-full rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};

export default Platos;
