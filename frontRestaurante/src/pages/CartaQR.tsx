import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CreditCard, Minus, Plus, ShoppingBag, UtensilsCrossed, X } from 'lucide-react';
import { useCarrito } from '../hooks/useCarrito';
import {
    useCartaPublica,
    useCartaQR,
    usePagarMesa,
    usePagarPedido,
    useSolicitarCuentaMesa,
    useSeguimientoPedidosPorMesa,
} from '../hooks/useCartaQR';
import type { CartaPublicaResponse } from '../interfaces/carta.interface';
import type { ItemCuentaMesa, PedidoSeguimientoMesa } from '../interfaces/pedido.interface';
import type { Producto } from '../interfaces/producto.interface';

function obtenerOSesionMesaId(storageKey: string): string {
    const existente = localStorage.getItem(storageKey);
    if (existente) return existente;

    const nuevoId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `mesa-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    localStorage.setItem(storageKey, nuevoId);
    return nuevoId;
}

const ESTADOS_COMENSAL: Record<string, { label: string; clase: string }> = {
    PENDIENTE: { label: 'Recibido', clase: 'bg-amber-100 text-amber-800' },
    EN_COCINA: { label: 'En cocina', clase: 'bg-blue-100 text-blue-800' },
    LISTO: { label: '¡Listo! En camino a tu mesa', clase: 'bg-emerald-100 text-emerald-800' },
    ENTREGADO: { label: 'Entregado', clase: 'bg-green-100 text-green-800' },
};

type EstiloIdentidadCarta = React.CSSProperties & {
    '--color-primario': string;
    '--color-secundario': string;
};

const obtenerEstiloIdentidadCarta = (carta: CartaPublicaResponse): EstiloIdentidadCarta => {
    const tipografia = carta.tipografia === 'Poppins' || carta.tipografia === 'Playfair Display'
        ? carta.tipografia
        : 'Inter';
    const familia = tipografia === 'Playfair Display' ? 'serif' : 'sans-serif';
    return {
        '--color-primario': carta.colorPrimario ?? '#f97316',
        '--color-secundario': carta.colorSecundario ?? '#0f172a',
        fontFamily: `"${tipografia}", ${familia}`,
    };
};

const AvisoPago = ({ resultado }: { resultado: string | null }) => {
    if (resultado === 'ok') {
        return (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                ¡Pago confirmado! Recibimos tu pago.
            </p>
        );
    }
    if (resultado === 'error') {
        return (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
                No se pudo completar el pago. Intentá nuevamente o pedí ayuda al personal.
            </p>
        );
    }
    if (resultado === 'pendiente') {
        return (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                Tu pago está pendiente de confirmación.
            </p>
        );
    }
    return null;
};

interface CatalogoCartaProps {
    carta: CartaPublicaResponse;
    modoSoloLectura: boolean;
    cuentaSolicitada?: boolean;
    cantidadDe?: (productoId: number) => number;
    agregarAlCarrito?: (producto: Producto) => void;
    quitarDelCarrito?: (productoId: number) => void;
}

const CatalogoCarta = ({
    carta,
    modoSoloLectura,
    cuentaSolicitada = false,
    cantidadDe,
    agregarAlCarrito,
    quitarDelCarrito,
}: CatalogoCartaProps) => {
    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<number | 'TODAS'>('TODAS');
    const productosFiltrados = categoriaSeleccionada === 'TODAS'
        ? carta.productos
        : carta.productos.filter((producto) => producto.categoria?.id === categoriaSeleccionada);

    return (
        <>
            <section className="sticky top-[72px] z-30 -mx-4 border-b border-slate-200 bg-white/95 py-3 backdrop-blur">
                <div className="no-scrollbar mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4">
                    <button
                        type="button"
                        onClick={() => setCategoriaSeleccionada('TODAS')}
                        className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${categoriaSeleccionada === 'TODAS'
                            ? 'bg-[var(--color-secundario)] text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                            }`}
                    >
                        Todas
                    </button>
                    {carta.categorias.map((categoria) => (
                        <button
                            key={categoria.id}
                            type="button"
                            onClick={() => setCategoriaSeleccionada(categoria.id)}
                            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${categoriaSeleccionada === categoria.id
                                ? 'bg-[var(--color-secundario)] text-white'
                                : 'bg-white text-slate-700 border border-slate-200'
                                }`}
                        >
                            {categoria.nombre}
                        </button>
                    ))}
                </div>
            </section>

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                {productosFiltrados.map((producto) => {
                    const cantidad = cantidadDe?.(producto.id) ?? 0;
                    return (
                        <div
                            key={producto.id}
                            className="flex flex-row overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:flex-col"
                        >
                            {producto.imagenUrl ? (
                                <div className="order-2 h-28 w-28 shrink-0 sm:order-1 sm:h-48 sm:w-full">
                                    <img
                                        src={producto.imagenUrl}
                                        alt={producto.nombre}
                                        className="h-full w-full object-cover"
                                        loading="lazy"
                                    />
                                </div>
                            ) : (
                                <div className="order-2 flex h-28 w-28 shrink-0 items-center justify-center bg-slate-100 text-slate-400 sm:order-1 sm:h-48 sm:w-full">
                                    <UtensilsCrossed className="h-8 w-8 sm:h-10 sm:w-10" />
                                </div>
                            )}

                            <div className="order-1 flex min-w-0 flex-1 flex-col p-3 sm:order-2 sm:p-4">
                                <div className="mb-1 flex items-start justify-between gap-2">
                                    <h3 className="line-clamp-2 font-bold leading-tight text-slate-800 md:font-semibold">
                                        {producto.nombre}
                                    </h3>
                                    <span className="whitespace-nowrap text-sm font-extrabold text-[var(--color-primario)] sm:text-base">
                                        ${producto.precio}
                                    </span>
                                </div>
                                <p className="mb-2 line-clamp-2 flex-1 text-xs text-slate-500 sm:mb-4">
                                    {producto.descripcion}
                                </p>
                                {!modoSoloLectura && (
                                    cantidad > 0 ? (
                                        <div className="mt-auto flex items-center justify-end gap-3">
                                            <button
                                                type="button"
                                                aria-label={`Quitar una unidad de ${producto.nombre}`}
                                                onClick={() => quitarDelCarrito?.(producto.id)}
                                                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100"
                                            >
                                                <Minus className="h-4 w-4" />
                                            </button>
                                            <span aria-live="polite" className="min-w-5 text-center font-bold text-slate-800">
                                                {cantidad}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={cuentaSolicitada}
                                                aria-label={`Agregar una unidad de ${producto.nombre}`}
                                                onClick={() => agregarAlCarrito?.(producto)}
                                                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-primario)] text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                <Plus className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={cuentaSolicitada}
                                            onClick={() => agregarAlCarrito?.(producto)}
                                            className="mt-auto min-h-10 w-full rounded-xl bg-[var(--color-primario)] px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-85 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:mt-0"
                                        >
                                            + Agregar
                                        </button>
                                    )
                                )}
                            </div>
                        </div>
                    );
                })}
            </section>
        </>
    );
};

interface ResumenCuentaMesaProps {
    itemsCuenta: ItemCuentaMesa[];
    totalCuenta: number;
    cuentaSolicitada: boolean;
    hayPedidoListo: boolean;
    solicitandoCuenta: boolean;
    solicitarCuenta: () => void;
}

const ResumenCuentaMesa = ({
    itemsCuenta,
    totalCuenta,
    cuentaSolicitada,
    hayPedidoListo,
    solicitandoCuenta,
    solicitarCuenta,
}: ResumenCuentaMesaProps) => (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="font-extrabold text-slate-900">Tu Cuenta</h3>
        {itemsCuenta.length > 0 ? (
            <div className="divide-y divide-slate-100">
                {itemsCuenta.map((item) => (
                    <div key={`${item.pedidoId}-${item.id}`} className="flex justify-between gap-3 py-2 text-sm">
                        <span className="text-slate-700">
                            {item.cantidad} x {item.nombreProducto}
                            <span className="block text-xs text-slate-400">
                                Pedido #{item.pedidoId}
                                {item.precioUnitario !== null
                                    ? ` · $${item.precioUnitario.toFixed(2)} c/u`
                                    : ''}
                            </span>
                        </span>
                        <span className="whitespace-nowrap font-semibold text-[var(--color-primario)]">
                            {item.subtotal !== null ? `$${item.subtotal.toFixed(2)}` : '—'}
                        </span>
                    </div>
                ))}
            </div>
        ) : (
            <p className="text-sm text-slate-500">No hay ítems en la cuenta de esta mesa.</p>
        )}
        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="font-bold text-slate-700">Total a pagar</span>
            <span className="text-xl font-black text-[var(--color-primario)]">
                ${totalCuenta.toFixed(2)}
            </span>
        </div>
        <button
            type="button"
            disabled={!hayPedidoListo || solicitandoCuenta || cuentaSolicitada || totalCuenta <= 0}
            onClick={solicitarCuenta}
            className="w-full rounded-xl bg-[var(--color-primario)] py-3 font-bold text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
        >
            {cuentaSolicitada
                ? 'Cuenta solicitada'
                : solicitandoCuenta
                    ? 'Avisando al camarero...'
                    : 'Pedir la cuenta (Efectivo)'}
        </button>
        {!hayPedidoListo && !cuentaSolicitada && (
            <p className="text-center text-xs text-slate-500">
                Podrás pedir la cuenta cuando tu pedido esté listo.
            </p>
        )}
        {cuentaSolicitada && (
            <p role="status" className="text-center text-sm font-semibold text-emerald-700">
                En breve el camarero se acercará a tu mesa.
            </p>
        )}
    </div>
);

const AccionPagoPedido = ({ pedidoId }: { pedidoId: number }) => {
    const pagarPedidoMutation = usePagarPedido();

    return (
        <button
            type="button"
            disabled={pagarPedidoMutation.isPending}
            onClick={() => pagarPedidoMutation.mutate(pedidoId)}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
            <CreditCard className="h-4 w-4" />
            {pagarPedidoMutation.isPending ? 'Preparando pago...' : 'Pagar con Mercado Pago'}
        </button>
    );
};

const AccionPagoMesa = ({
    restauranteId,
    numeroMesa,
    totalPendiente,
}: {
    restauranteId: string | undefined;
    numeroMesa: number;
    totalPendiente: number;
}) => {
    const pagarMesaMutation = usePagarMesa(restauranteId, numeroMesa);

    return (
        <button
            type="button"
            disabled={pagarMesaMutation.isPending || totalPendiente <= 0}
            onClick={() => pagarMesaMutation.mutate()}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
            <CreditCard className="h-4 w-4 shrink-0" />
            {pagarMesaMutation.isPending
                ? 'Preparando pago...'
                : `Pagar con Mercado Pago ($${totalPendiente.toFixed(2)})`}
        </button>
    );
};

const obtenerTotalPendienteMesa = (pedidos: PedidoSeguimientoMesa[]) =>
    pedidos.reduce((total, pedido) => {
        if (pedido.pagado) return total;
        const precioFinal = typeof pedido.precioFinal === 'number'
            && Number.isFinite(pedido.precioFinal)
            ? pedido.precioFinal
            : null;
        const subtotales = pedido.detalles.map((detalle) => {
            const cantidad = Number(detalle.cantidad);
            if (typeof detalle.subtotal === 'number'
                && Number.isFinite(detalle.subtotal)
            ) {
                return detalle.subtotal;
            }
            return typeof detalle.precioUnitario === 'number'
                && Number.isFinite(detalle.precioUnitario)
                ? detalle.precioUnitario * cantidad
                : null;
        });
        const tieneTodosLosSubtotales = subtotales.length > 0
            && subtotales.every((subtotal): subtotal is number => subtotal !== null);
        const subtotalPedido = tieneTodosLosSubtotales
            ? subtotales.reduce((subtotal, actual) => subtotal + actual, 0)
            : precioFinal ?? subtotales.reduce<number>(
                (subtotal, actual) => subtotal + (actual ?? 0),
                0
            );
        return total + subtotalPedido;
    }, 0);

const TarjetaPedidoMesa = ({
    pedido,
    pagoAlPedir,
}: {
    pedido: PedidoSeguimientoMesa;
    pagoAlPedir: boolean;
}) => {
    const estado = pedido.pagado
        ? { label: 'Pagado', clase: 'bg-emerald-100 text-emerald-800' }
        : pedido.estado === 'LISTO'
            ? { label: 'Listo', clase: 'bg-emerald-100 text-emerald-800' }
            : (
                ESTADOS_COMENSAL[pedido.estado] ?? {
                    label: pedido.estado,
                    clase: 'bg-slate-200 text-slate-700',
                }
            );

    return (
        <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
                <h3 className="min-w-0 truncate text-sm font-bold text-slate-800">
                    Pedido #{pedido.id}
                </h3>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${estado.clase}`}>
                    {estado.label}
                </span>
            </div>
            <div className="mt-2 min-w-0">
                <ul className="space-y-0.5 text-xs text-slate-600">
                    {pedido.detalles.map((detalle) => (
                        <li key={detalle.id}>
                            <span className="font-semibold text-slate-800">{detalle.cantidad}x</span>{' '}
                            {detalle.nombreProducto}
                        </li>
                    ))}
                </ul>
                {(pedido.estado === 'PENDIENTE' || pedido.estado === 'EN_COCINA') && (
                    <p className="mt-1 text-xs font-semibold text-amber-700">
                        Demora estimada: ~{pedido.minutosDemoraEstimada ?? 15} min
                    </p>
                )}
            </div>
            {pagoAlPedir && !pedido.pagado && (
                <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
                    <span className="self-start rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                        Pendiente de pago
                    </span>
                    <AccionPagoPedido pedidoId={pedido.id} />
                </div>
            )}
        </article>
    );
};

const SeguimientoPedidosMesa = ({
    restauranteId,
    numeroMesa,
    sesionMesaId,
    pagoAlPedir,
}: {
    restauranteId: string | undefined;
    numeroMesa: number;
    sesionMesaId: string;
    pagoAlPedir: boolean;
}) => {
    const {
        pedidosActivosMesa,
        itemsCuenta,
        totalCuenta,
        cuentaSolicitada,
        hayPedidoListo,
        isLoading,
        isError,
    } = useSeguimientoPedidosPorMesa(
        restauranteId,
        numeroMesa,
        sesionMesaId
    );
    const solicitarCuentaMutation = useSolicitarCuentaMesa(restauranteId, numeroMesa);
    const totalPendienteMesa = obtenerTotalPendienteMesa(pedidosActivosMesa);

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-700">
                Seguimiento de pedidos · Mesa #{numeroMesa}
            </h2>
            {isLoading && <p className="text-sm text-slate-500">Consultando pedidos activos...</p>}
            {isError && (
                <p role="alert" className="text-sm text-red-600">
                    No pudimos consultar los pedidos de esta mesa.
                </p>
            )}
            {!isLoading && !isError && pedidosActivosMesa.length === 0 && (
                <p className="text-sm text-slate-500">No hay pedidos activos en esta mesa.</p>
            )}
            <div className="space-y-2">
                {pedidosActivosMesa.map((pedido) => (
                    <TarjetaPedidoMesa
                        key={pedido.id}
                        pedido={pedido}
                        pagoAlPedir={pagoAlPedir}
                    />
                ))}
            </div>
            {!isLoading && !isError && !pagoAlPedir
                && pedidosActivosMesa.some((pedido) => !pedido.pagado) && (
                    <AccionPagoMesa
                        restauranteId={restauranteId}
                        numeroMesa={numeroMesa}
                        totalPendiente={totalPendienteMesa}
                    />
                )}
            {!isLoading && !isError && (
                pedidosActivosMesa.some((pedido) => !pedido.pagado) ? (
                    <ResumenCuentaMesa
                        itemsCuenta={itemsCuenta}
                        totalCuenta={totalCuenta}
                        cuentaSolicitada={cuentaSolicitada}
                        hayPedidoListo={hayPedidoListo}
                        solicitandoCuenta={solicitarCuentaMutation.isPending}
                        solicitarCuenta={() => solicitarCuentaMutation.mutate()}
                    />
                ) : pedidosActivosMesa.length > 0 ? (
                    <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center font-semibold text-emerald-800">
                        Todo pago — ¡Gracias por tu visita!
                    </p>
                ) : null
            )}
        </section>
    );
};

const CartaQRSoloLectura = ({ restauranteId }: { restauranteId: string | undefined }) => {
    const [searchParams] = useSearchParams();
    const mesaParam = searchParams.get('mesa');
    const mesaParsed = mesaParam !== null && /^\d+$/.test(mesaParam) ? Number(mesaParam) : undefined;
    const numeroMesa = mesaParsed && Number.isSafeInteger(mesaParsed) ? mesaParsed : undefined;
    const [sesionMesaId] = useState(() =>
        numeroMesa === undefined
            ? ''
            : obtenerOSesionMesaId(`carta_qr_sesion_${restauranteId ?? '0'}_mesa_${numeroMesa}`)
    );
    const { carta, isLoading, isError } = useCartaPublica(restauranteId);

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
        <div className="min-h-screen bg-slate-50" style={obtenerEstiloIdentidadCarta(carta)}>
            <header className="sticky top-0 z-40 h-[72px] px-4 py-4 text-white" style={{ backgroundColor: 'var(--color-secundario)' }}>
                <div className="mx-auto flex h-full max-w-6xl items-center">
                    {carta.logoUrl ? (
                        <img
                            src={carta.logoUrl}
                            alt={carta.nombreRestaurante}
                            className="mr-3 h-12 w-12 shrink-0 rounded-full border border-white/20 bg-white object-cover shadow-sm sm:h-14 sm:w-14"
                        />
                    ) : null}
                    <div>
                        <h1 className="text-lg font-extrabold leading-tight md:font-semibold">
                            {carta.nombreRestaurante}
                        </h1>
                        <p className="text-xs text-slate-300">Carta Digital</p>
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-6xl space-y-6 px-4 pt-4">
                <AvisoPago resultado={searchParams.get('pago')} />
                <p className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900">
                    Consultá nuestra carta y llamá al camarero para hacer tu pedido.
                </p>
                {numeroMesa !== undefined && (
                    <SeguimientoPedidosMesa
                        restauranteId={restauranteId}
                        numeroMesa={numeroMesa}
                        sesionMesaId={sesionMesaId}
                        pagoAlPedir={carta.pagoAlPedir}
                    />
                )}
                <CatalogoCarta carta={carta} modoSoloLectura />
            </main>
        </div>
    );
};

const CartaQR = ({ modoSoloLectura = false }: { modoSoloLectura?: boolean }) => {
    const { restauranteId } = useParams();
    return modoSoloLectura
        ? <CartaQRSoloLectura restauranteId={restauranteId} />
        : <CartaQRInteractiva restauranteId={restauranteId} />;
};

const CartaQRInteractiva = ({ restauranteId }: { restauranteId: string | undefined }) => {
    const [searchParams] = useSearchParams();

    const mesaParam = Number(searchParams.get('mesa'));
    const numeroMesa = Number.isFinite(mesaParam) && mesaParam > 0 ? mesaParam : 1;

    const [sesionMesaId] = useState(() =>
        obtenerOSesionMesaId(`carta_qr_sesion_${restauranteId ?? '0'}_mesa_${numeroMesa}`)
    );

    const [mostrarCarrito, setMostrarCarrito] = useState(false);
    const {
        carrito,
        agregarAlCarrito,
        quitarDelCarrito,
        actualizarCantidad,
        actualizarObservaciones,
        limpiarCarrito,
        cantidadDe,
        totalItems,
        totalPrecio,
    } = useCarrito();
    const {
        carta,
        isLoading,
        isError,
        pedidosActivosMesa,
        itemsCuenta,
        totalCuenta,
        cuentaSolicitada,
        hayPedidoListo,
        confirmarPedidoMutation,
        solicitarCuentaMutation,
    } = useCartaQR({
        restauranteId,
        numeroMesa,
        sesionMesaId,
        carrito,
        limpiarCarrito,
        cerrarCarrito: () => setMostrarCarrito(false),
    });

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
        <div className="min-h-screen bg-slate-50 pb-28" style={obtenerEstiloIdentidadCarta(carta)}>
            {/* Header */}
            <header className="sticky top-0 z-40 h-[72px] px-4 py-4 text-white" style={{ backgroundColor: 'var(--color-secundario)' }}>
                <div className="mx-auto flex h-full max-w-6xl items-center justify-between">
                    <div className="flex min-w-0 items-center">
                        {carta.logoUrl ? (
                            <img
                                src={carta.logoUrl}
                                alt={carta.nombreRestaurante}
                                className="mr-3 h-12 w-12 shrink-0 rounded-full border border-white/20 bg-white object-cover shadow-sm sm:h-14 sm:w-14"
                            />
                        ) : null}
                        <div>
                            <h1 className="text-lg font-extrabold leading-tight md:font-semibold">
                                {carta.nombreRestaurante}
                            </h1>
                            <p className="text-xs text-slate-300">Carta Digital</p>
                        </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--color-primario)] px-3 py-1.5 text-xs font-bold text-white">
                        Mesa #{numeroMesa}
                    </span>
                </div>
            </header>

            <main className="mx-auto max-w-6xl space-y-6 px-4 pt-4">
                <AvisoPago resultado={searchParams.get('pago')} />
                {/* Pedidos activos de esta mesa */}
                {pedidosActivosMesa.length > 0 && (
                    <section className="space-y-2">
                        <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider md:font-semibold">
                            Tus Pedidos en esta Mesa
                        </h2>
                        <div className="space-y-2">
                            {pedidosActivosMesa.map((pedido) => (
                                <TarjetaPedidoMesa
                                    key={pedido.id}
                                    pedido={pedido}
                                    pagoAlPedir={carta.pagoAlPedir}
                                />
                            ))}
                        </div>
                        {!carta.pagoAlPedir
                            && pedidosActivosMesa.some((pedido) => !pedido.pagado) && (
                                <AccionPagoMesa
                                    restauranteId={restauranteId}
                                    numeroMesa={numeroMesa}
                                    totalPendiente={obtenerTotalPendienteMesa(pedidosActivosMesa)}
                                />
                            )}
                        {pedidosActivosMesa.some((pedido) => !pedido.pagado) ? (
                            <ResumenCuentaMesa
                                itemsCuenta={itemsCuenta}
                                totalCuenta={totalCuenta}
                                cuentaSolicitada={cuentaSolicitada}
                                hayPedidoListo={hayPedidoListo}
                                solicitandoCuenta={solicitarCuentaMutation.isPending}
                                solicitarCuenta={() => solicitarCuentaMutation.mutate()}
                            />
                        ) : (
                            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center font-semibold text-emerald-800">
                                Todo pago — ¡Gracias por tu visita!
                            </p>
                        )}
                    </section>
                )}

                <CatalogoCarta
                    carta={carta}
                    modoSoloLectura={false}
                    cuentaSolicitada={cuentaSolicitada}
                    cantidadDe={cantidadDe}
                    agregarAlCarrito={agregarAlCarrito}
                    quitarDelCarrito={quitarDelCarrito}
                />
            </main>

            {/* Barra inferior fija del carrito */}
            {totalItems > 0 && (
                <div className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
                    <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
                        <div className="shrink-0">
                            <p className="text-xs text-slate-500 font-medium">
                                {totalItems} {totalItems === 1 ? 'ítem' : 'ítems'} en tu pedido
                            </p>
                            <p className="text-lg font-extrabold text-[var(--color-primario)]">${totalPrecio.toFixed(2)}</p>
                        </div>
                        <button
                            type="button"
                            disabled={cuentaSolicitada}
                            onClick={() => setMostrarCarrito(true)}
                            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-primario)] px-3 text-sm font-bold text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-5"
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
                                                onClick={() => quitarDelCarrito(item.producto.id)}
                                                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-700"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </button>
                                            <span className="font-bold text-sm w-5 text-center">
                                                {item.cantidad}
                                            </span>
                                            <button
                                                type="button"
                                                disabled={cuentaSolicitada}
                                                onClick={() => actualizarCantidad(item.producto.id, 1)}
                                                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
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
                                <span className="text-[var(--color-primario)]">${totalPrecio.toFixed(2)}</span>
                            </div>
                            <button
                                type="button"
                                disabled={confirmarPedidoMutation.isPending || cuentaSolicitada}
                                onClick={() => confirmarPedidoMutation.mutate()}
                                className="w-full rounded-xl bg-[var(--color-primario)] py-3 font-bold text-white transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {confirmarPedidoMutation.isPending
                                    ? 'Enviando pedido...'
                                    : 'Confirmar Pedido'}
                            </button>
                            <button
                                type="button"
                                disabled={confirmarPedidoMutation.isPending}
                                onClick={() => {
                                    limpiarCarrito();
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
