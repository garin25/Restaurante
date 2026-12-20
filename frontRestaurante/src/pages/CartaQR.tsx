import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';
import { Minus, Plus, ShoppingBag, UtensilsCrossed, X } from 'lucide-react';
import { api } from '../api/axiosConfig';
import type {Producto } from '../interfaces/producto.interface';
import type { Pedido } from '../interfaces/pedido.interface';
import { extraerMensajeError } from '../utils/errorMessage';
import type { CartaPublicaResponse, ItemCarrito } from '../interfaces/carta.interface';

function obtenerOSesionMesaId(storageKey: string): string {
    const existente = sessionStorage.getItem(storageKey);
    if (existente) return existente;

    const nuevoId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `mesa-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    sessionStorage.setItem(storageKey, nuevoId);
    return nuevoId;
}

const ESTADOS_COMENSAL: Record<string, { label: string; clase: string }> = {
    PENDIENTE: { label: 'Recibido', clase: 'bg-amber-100 text-amber-800' },
    EN_COCINA: { label: 'En cocina', clase: 'bg-blue-100 text-blue-800' },
    LISTO: { label: 'Listo para entregar', clase: 'bg-emerald-100 text-emerald-800' },
    ENTREGADO: { label: 'Entregado', clase: 'bg-green-100 text-green-800' },
};

const CartaQR = () => {
    const { restauranteId } = useParams();
    const [searchParams] = useSearchParams();
    const queryClient = useQueryClient();

    const mesaParam = Number(searchParams.get('mesa'));
    const numeroMesa = Number.isFinite(mesaParam) && mesaParam > 0 ? mesaParam : 1;

    const [sesionMesaId] = useState(() =>
        obtenerOSesionMesaId(`carta_qr_sesion_${restauranteId ?? '0'}_mesa_${numeroMesa}`)
    );

    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<number | 'TODAS'>('TODAS');
    const [carrito, setCarrito] = useState<ItemCarrito[]>([]);
    const [mostrarCarrito, setMostrarCarrito] = useState(false);

    const { data: carta, isLoading, isError } = useQuery<CartaPublicaResponse>({
        queryKey: ['carta-publica', restauranteId],
        enabled: !!restauranteId,
        queryFn: async () => {
            const res = await api.get(`/api/public/restaurantes/${restauranteId}/carta`);
            return res.data;
        },
    });

    const { data: pedidosMesa = [] } = useQuery<Pedido[]>({
        queryKey: ['pedidos-mesa', restauranteId, sesionMesaId],
        enabled: !!restauranteId && !!sesionMesaId,
        queryFn: async () => {
            const res = await api.get(
                `/api/public/restaurantes/${restauranteId}/mesas/${sesionMesaId}/pedidos`
            );
            return res.data;
        },
    });

    const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

    useEffect(() => {
        if (!restauranteId || !sesionMesaId) return;

        const queryKey = ['pedidos-mesa', restauranteId, sesionMesaId];
        const stompClient = new Client({
            webSocketFactory: () => new SockJS(`${baseUrl}/ws-restaurante`),
            onConnect: () => {
                stompClient.subscribe(`/topic/restaurante/${restauranteId}/pedidos`, (mensaje) => {
                    const pedidoActualizado: Pedido = JSON.parse(mensaje.body);
                    if (pedidoActualizado.sesionMesaId !== sesionMesaId) {
                        return;
                    }

                    const pedidoAnterior = queryClient.getQueryData<Pedido[]>(queryKey)
                        ?.find((pedido) => pedido.id === pedidoActualizado.id);
                    queryClient.setQueryData<Pedido[]>(queryKey, (prev = []) => {
                        const existe = prev.some((p) => p.id === pedidoActualizado.id);
                        if (existe) {
                            return prev.map((p) => (p.id === pedidoActualizado.id ? pedidoActualizado : p));
                        }
                        return [pedidoActualizado, ...prev];
                    });

                    if (
                        pedidoAnterior
                        && pedidoAnterior.minutosDemoraEstimada !== pedidoActualizado.minutosDemoraEstimada
                    ) {
                        toast(`Pedido #${pedidoActualizado.id}: demora estimada ~${pedidoActualizado.minutosDemoraEstimada ?? 15} min`, {
                            icon: '⏱',
                        });
                    } else {
                        const infoEstado = ESTADOS_COMENSAL[pedidoActualizado.estado];
                        toast(`Pedido #${pedidoActualizado.id}: ${infoEstado?.label ?? pedidoActualizado.estado}`, {
                            icon: '🔔',
                        });
                    }
                });
            },
        });

        stompClient.activate();
        return () => {
            if (stompClient.active) stompClient.deactivate();
        };
    }, [restauranteId, sesionMesaId, baseUrl, queryClient]);

    const confirmarPedidoMutation = useMutation({
        mutationFn: async () => {
            const payload = {
                numeroMesa,
                sesionMesaId,
                items: carrito.map((item) => ({
                    productoId: item.producto.id,
                    cantidad: item.cantidad,
                    observaciones: item.observaciones.trim() || null,
                })),
            };
            const res = await api.post(`/api/public/restaurantes/${restauranteId}/pedidos`, payload);
            return res.data as Pedido;
        },
        onSuccess: (nuevoPedido) => {
            setCarrito([]);
            setMostrarCarrito(false);
            queryClient.setQueryData<Pedido[]>(
                ['pedidos-mesa', restauranteId, sesionMesaId],
                (prev = []) => (prev.some((p) => p.id === nuevoPedido.id) ? prev : [nuevoPedido, ...prev])
            );
            toast.success(`¡Pedido #${nuevoPedido.id} enviado a la cocina!`);
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo enviar el pedido'));
        },
    });

    const solicitarCuentaMutation = useMutation({
        mutationFn: async () => {
            const res = await api.post(
                `/api/public/restaurantes/${restauranteId}/mesas/${encodeURIComponent(sesionMesaId)}/pedir-cuenta`
            );
            return res.data as Pedido[];
        },
        onSuccess: (pedidosActualizados) => {
            queryClient.setQueryData<Pedido[]>(
                ['pedidos-mesa', restauranteId, sesionMesaId],
                pedidosActualizados
            );
            toast.success('El camarero ya fue avisado. Gracias.');
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo avisar al camarero'));
        },
    });

    const agregarAlCarrito = (producto: Producto) => {
        setCarrito((prev) => {
            const existente = prev.find((item) => item.producto.id === producto.id);
            if (existente) {
                return prev.map((item) =>
                    item.producto.id === producto.id
                        ? { ...item, cantidad: item.cantidad + 1 }
                        : item
                );
            }
            return [...prev, { producto, cantidad: 1, observaciones: '' }];
        });
        toast.success(`${producto.nombre} agregado`, { duration: 1500 });
    };

    const actualizarCantidad = (productoId: number, delta: number) => {
        setCarrito((prev) =>
            prev
                .map((item) =>
                    item.producto.id === productoId
                        ? { ...item, cantidad: item.cantidad + delta }
                        : item
                )
                .filter((item) => item.cantidad > 0)
        );
    };

    const actualizarObservaciones = (productoId: number, observaciones: string) => {
        setCarrito((prev) =>
            prev.map((item) =>
                item.producto.id === productoId ? { ...item, observaciones } : item
            )
        );
    };

    const productosFiltrados = !carta?.productos
        ? []
        : categoriaSeleccionada === 'TODAS'
            ? carta.productos
            : carta.productos.filter((p) => p.categoria?.id === categoriaSeleccionada);

    const totalItems = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    const totalPrecio = carrito.reduce(
        (acc, item) => acc + item.cantidad * item.producto.precio,
        0
    );
    const pedidosActivosMesa = pedidosMesa.filter((pedido) => pedido.estado !== 'CANCELADO');
    const itemsCuenta = pedidosActivosMesa.flatMap((pedido) =>
        pedido.detalles.map((detalle) => ({
            ...detalle,
            pedidoId: pedido.id,
            subtotal: Number.isFinite(detalle.subtotal)
                ? detalle.subtotal
                : detalle.producto.precio * detalle.cantidad,
        }))
    );
    const totalCuenta = itemsCuenta.reduce((total, item) => total + item.subtotal, 0);
    const cuentaSolicitada = pedidosMesa.some((pedido) => pedido.cuentaSolicitada === true);
    const hayPedidoListo = pedidosActivosMesa.some(
        (pedido) => pedido.estado === 'LISTO' || pedido.estado === 'ENTREGADO'
    );

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
                <p className="text-slate-600 font-semibold">Cargando carta...</p>
            </div>
        );
    }

    if (isError || !carta) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center">
                <p className="text-red-600 font-semibold">
                    No pudimos cargar la carta de este restaurante.
                </p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 pb-28">
            {/* Header */}
            <header className="sticky top-0 z-40 h-[72px] bg-slate-900 px-4 py-4 text-white">
                <div className="mx-auto flex h-full max-w-6xl items-center justify-between">
                    <div>
                        <h1 className="text-lg font-extrabold leading-tight md:font-semibold">
                            {carta.nombreRestaurante}
                        </h1>
                        <p className="text-xs text-slate-300">Carta Digital</p>
                    </div>
                    <span className="bg-orange-500 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                        Mesa #{numeroMesa}
                    </span>
                </div>
            </header>

            <main className="mx-auto max-w-6xl space-y-6 px-4 pt-4">
                {/* Pedidos activos de esta mesa */}
                {pedidosActivosMesa.length > 0 && (
                    <section className="space-y-2">
                        <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider md:font-semibold">
                            Tus Pedidos en esta Mesa
                        </h2>
                        <div className="space-y-2">
                            {pedidosActivosMesa.map((pedido) => {
                                const badge = ESTADOS_COMENSAL[pedido.estado] ?? {
                                    label: pedido.estado,
                                    clase: 'bg-slate-200 text-slate-700',
                                };
                                return (
                                    <div
                                        key={pedido.id}
                                        className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between shadow-sm"
                                    >
                                        <div>
                                            <p className="font-bold text-slate-800 text-sm">
                                                Pedido #{pedido.id}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {pedido.detalles
                                                    .map((d) => `${d.cantidad}x ${d.producto.nombre}`)
                                                    .join(', ')}
                                            </p>
                                            {(pedido.estado === 'PENDIENTE' || pedido.estado === 'EN_COCINA') && (
                                                <p className="text-xs font-semibold text-amber-700 mt-1">
                                                    Demora estimada: ~{pedido.minutosDemoraEstimada ?? 15} min
                                                </p>
                                            )}
                                        </div>
                                        <span
                                            className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${badge.clase}`}
                                        >
                                            {badge.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                            <h3 className="font-extrabold text-slate-900">Tu Cuenta</h3>
                            <div className="divide-y divide-slate-100">
                                {itemsCuenta.map((item) => (
                                    <div key={`${item.pedidoId}-${item.id}`} className="py-2 flex justify-between gap-3 text-sm">
                                        <span className="text-slate-700">
                                            {item.cantidad} x {item.producto.nombre}
                                            <span className="block text-xs text-slate-400">
                                                Pedido #{item.pedidoId}
                                            </span>
                                        </span>
                                        <span className="font-semibold text-slate-800 whitespace-nowrap">
                                            ${item.subtotal.toFixed(2)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <div className="border-t border-slate-200 pt-3 flex justify-between items-center">
                                <span className="font-bold text-slate-700">Total a pagar</span>
                                <span className="text-xl font-black text-slate-900">
                                    ${totalCuenta.toFixed(2)}
                                </span>
                            </div>
                            {hayPedidoListo ? (
                                <button
                                    type="button"
                                    disabled={solicitarCuentaMutation.isPending || cuentaSolicitada || totalCuenta <= 0}
                                    onClick={() => solicitarCuentaMutation.mutate()}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-3 rounded-xl transition-colors"
                                >
                                    {cuentaSolicitada
                                        ? 'Cuenta solicitada'
                                        : solicitarCuentaMutation.isPending
                                            ? 'Avisando al camarero...'
                                            : 'Pedir la cuenta (Efectivo)'}
                                </button>
                            ) : (
                                <p className="text-xs text-slate-500 text-center">
                                    Podrás pedir la cuenta cuando tu pedido esté listo.
                                </p>
                            )}
                            {cuentaSolicitada && (
                                <p role="status" className="text-sm text-emerald-700 font-semibold text-center">
                                    El camarero ya fue avisado y se acercará a tu mesa.
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {/* Filtro por categoría */}
                <section className="sticky top-[72px] z-30 -mx-4 border-b border-slate-200 bg-white/95 py-3 backdrop-blur">
                    <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4">
                        <button
                            type="button"
                            onClick={() => setCategoriaSeleccionada('TODAS')}
                            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${categoriaSeleccionada === 'TODAS'
                                ? 'bg-slate-900 text-white'
                                : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                        >
                            Todas
                        </button>
                        {carta.categorias.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setCategoriaSeleccionada(cat.id)}
                                className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${categoriaSeleccionada === cat.id
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-white text-slate-700 border border-slate-200'
                                    }`}
                            >
                                {cat.nombre}
                            </button>
                        ))}
                    </div>
                </section>

                {/* Lista de productos */}
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                    {productosFiltrados.map((producto) => (
                        <div
                            key={producto.id}
                            className="flex flex-row overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-col"
                        >
                            {producto.imagenUrl ? (
                                <div className="order-2 self-stretch w-28 shrink-0 sm:order-1 sm:h-40 sm:w-full">
                                    <img
                                        src={producto.imagenUrl}
                                        alt={producto.nombre}
                                        className="h-full w-full object-cover"
                                        loading="lazy"
                                    />
                                </div>
                            ) : (
                                <div className="order-2 self-stretch flex w-28 shrink-0 items-center justify-center bg-slate-100 text-slate-400 sm:order-1 sm:h-40 sm:w-full">
                                    <UtensilsCrossed className="h-8 w-8 sm:h-10 sm:w-10" />
                                </div>
                            )}

                            <div className="order-1 flex min-w-0 flex-1 flex-col p-3 sm:order-2 sm:p-4">
                                <div className="mb-1 flex items-start justify-between gap-2">
                                    <h3 className="line-clamp-2 font-bold leading-tight text-slate-800 md:font-semibold">
                                        {producto.nombre}
                                    </h3>
                                    <span className="whitespace-nowrap text-sm font-extrabold text-orange-600 sm:text-base">
                                        ${producto.precio}
                                    </span>
                                </div>
                                <p className="mb-2 line-clamp-2 flex-1 text-xs text-slate-500 sm:mb-4">
                                    {producto.descripcion}
                                </p>
                                {carrito.some((item) => item.producto.id === producto.id) ? (
                                    <div className="mt-auto flex items-center justify-end gap-3">
                                        <button
                                            type="button"
                                            aria-label={`Quitar una unidad de ${producto.nombre}`}
                                            onClick={() => actualizarCantidad(producto.id, -1)}
                                            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100"
                                        >
                                            <Minus className="h-4 w-4" />
                                        </button>
                                        <span aria-live="polite" className="min-w-5 text-center font-bold text-slate-800">
                                            {carrito.find((item) => item.producto.id === producto.id)?.cantidad}
                                        </span>
                                        <button
                                            type="button"
                                            aria-label={`Agregar una unidad de ${producto.nombre}`}
                                            onClick={() => agregarAlCarrito(producto)}
                                            className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white transition-colors hover:bg-slate-800"
                                        >
                                            <Plus className="h-4 w-4" />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => agregarAlCarrito(producto)}
                                        className="mt-auto min-h-10 w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-slate-800 active:scale-[0.98] sm:mt-0"
                                    >
                                        + Agregar
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </section>
            </main>

            {/* Barra inferior fija del carrito */}
            {totalItems > 0 && (
                <div className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
                    <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
                        <div className="shrink-0">
                            <p className="text-xs text-slate-500 font-medium">
                                {totalItems} {totalItems === 1 ? 'ítem' : 'ítems'} en tu pedido
                            </p>
                            <p className="text-lg font-extrabold text-slate-900">${totalPrecio.toFixed(2)}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setMostrarCarrito(true)}
                            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-3 text-sm font-bold text-white transition-colors hover:bg-orange-600 sm:flex-none sm:px-5"
                        >
                            <ShoppingBag className="h-5 w-5 shrink-0" />
                            <span>Ver Pedido ({totalItems}) · ${totalPrecio.toFixed(2)}</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Modal / Drawer del Carrito */}
            {mostrarCarrito && (
                <div
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setMostrarCarrito(false);
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="carta-pedido-title"
                        className="drawer-slide-up flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-white p-5 sm:rounded-3xl"
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                            <h2 id="carta-pedido-title" className="text-lg font-bold text-slate-900 md:font-semibold">
                                Tu Pedido · Mesa #{numeroMesa}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setMostrarCarrito(false)}
                                className="p-1 text-slate-500 hover:text-slate-900"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="overflow-y-auto py-4 space-y-4 flex-1">
                            {carrito.map((item) => (
                                <div
                                    key={item.producto.id}
                                    className="border border-slate-200 rounded-xl p-3 space-y-2"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <p className="font-bold text-slate-800 text-sm">
                                                {item.producto.nombre}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                ${item.producto.precio * item.cantidad}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => actualizarCantidad(item.producto.id, -1)}
                                                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-700"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </button>
                                            <span className="font-bold text-sm w-5 text-center">
                                                {item.cantidad}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => actualizarCantidad(item.producto.id, 1)}
                                                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-700"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                    <input
                                        type="text"
                                        value={item.observaciones}
                                        onChange={(e) =>
                                            actualizarObservaciones(item.producto.id, e.target.value)
                                        }
                                        placeholder="Observaciones (ej: sin cebolla)"
                                        className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-orange-500"
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="pt-3 border-t border-slate-200 space-y-3">
                            <div className="flex justify-between font-extrabold text-slate-900 text-lg">
                                <span>Total</span>
                                <span>${totalPrecio.toFixed(2)}</span>
                            </div>
                            <button
                                type="button"
                                disabled={confirmarPedidoMutation.isPending}
                                onClick={() => confirmarPedidoMutation.mutate()}
                                className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white font-bold py-3 rounded-xl transition-colors"
                            >
                                {confirmarPedidoMutation.isPending
                                    ? 'Enviando pedido...'
                                    : 'Confirmar Pedido'}
                            </button>
                            <button
                                type="button"
                                disabled={confirmarPedidoMutation.isPending}
                                onClick={() => {
                                    setCarrito([]);
                                    setMostrarCarrito(false);
                                }}
                                className="w-full rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CartaQR;
