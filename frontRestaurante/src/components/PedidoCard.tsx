import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChefHat, Clock, LayoutGrid, QrCode, ReceiptText, UtensilsCrossed, X } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import type { Pedido, PedidoSeguimientoMesa } from "../interfaces/pedido.interface"
import { api } from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { extraerMensajeError, extraerMensajeErrorPago } from '../utils/errorMessage';
import {
    cerrarMesaRequest,
    consultaEstadoMercadoPago,
    consultaPedidosActivosPorMesa,
    pagarPedidoRequest,
} from '../api/consultas';

const formatearHoraBuenosAires = (fecha: string): string | null => {
    const fechaUtc = /(?:Z|[+-]\d{2}:\d{2})$/i.test(fecha) ? fecha : `${fecha}Z`;
    const fechaParseada = new Date(fechaUtc);
    if (Number.isNaN(fechaParseada.getTime())) return null;

    return new Intl.DateTimeFormat('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(fechaParseada);
};

const obtenerSubtotalDetalleMesa = (
    detalle: PedidoSeguimientoMesa['detalles'][number]
): number => {
    if (typeof detalle.subtotal === 'number' && Number.isFinite(detalle.subtotal)) {
        return detalle.subtotal;
    }
    if (typeof detalle.precioUnitario === 'number' && Number.isFinite(detalle.precioUnitario)) {
        return detalle.precioUnitario * detalle.cantidad;
    }
    return 0;
};

const obtenerTotalPedidoMesa = (pedido: PedidoSeguimientoMesa): number => {
    if (typeof pedido.precioFinal === 'number' && Number.isFinite(pedido.precioFinal)) {
        return pedido.precioFinal;
    }
    return pedido.detalles.reduce((total, detalle) => total + obtenerSubtotalDetalleMesa(detalle), 0);
};

const obtenerPrecioUnitarioMesa = (
    detalle: PedidoSeguimientoMesa['detalles'][number]
): number => {
    if (typeof detalle.precioUnitario === 'number' && Number.isFinite(detalle.precioUnitario)) {
        return detalle.precioUnitario;
    }
    return detalle.cantidad > 0 ? obtenerSubtotalDetalleMesa(detalle) / detalle.cantidad : 0;
};

interface ProductoThumbnailProps {
    imagenUrl?: string | null;
    nombre: string;
}

const ProductoThumbnail = ({ imagenUrl, nombre }: ProductoThumbnailProps) => {
    const [errorCarga, setErrorCarga] = useState(false);
    const urlValida = imagenUrl?.trim();

    if (!urlValida || errorCarga) {
        return (
            <div
                className="w-14 h-14 shrink-0 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400"
                title={nombre}
                aria-label={nombre}
            >
                <UtensilsCrossed className="w-6 h-6" />
            </div>
        );
    }

    return (
        <img
            className="w-14 h-14 shrink-0 object-cover rounded-xl shadow-sm border border-slate-100"
            src={urlValida}
            alt={nombre}
            loading="lazy"
            onError={() => setErrorCarga(true)}
        />
    );
};

interface Props {
    pedido: Pedido,
    cuentaSolicitada?: boolean,
}
const PedidoCard = ({ pedido, cuentaSolicitada = false }: Props) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [mostrarCuenta, setMostrarCuenta] = useState(false);
    const [mostrarConfirmarCancelar, setMostrarConfirmarCancelar] = useState(false);
    const [enlacePago, setEnlacePago] = useState<string | null>(null);
    const restauranteId = user?.restauranteId?.toString();
    const estadoMercadoPagoQuery = useQuery(
        consultaEstadoMercadoPago(
            user?.restauranteId,
            user?.rolPrincipal === 'ROLE_ADMIN'
        )
    );
    const consultaPedidosActivosMesa = consultaPedidosActivosPorMesa(
        restauranteId,
        pedido.numeroMesa ?? 0
    );
    const pedidosActivosMesaQuery = useQuery({
        ...consultaPedidosActivosMesa,
        enabled: mostrarCuenta && pedido.numeroMesa != null && !!restauranteId,
    });
    const pedidosActivosMesa = pedidosActivosMesaQuery.data ?? [];
    const pedidosPendientesDePagoMesa = pedidosActivosMesa.filter((pedidoActivo) => !pedidoActivo.pagado);
    const totalMesa = pedidosPendientesDePagoMesa.reduce(
        (total, pedidoActivo) => total + obtenerTotalPedidoMesa(pedidoActivo),
        0
    );
    /*const clase = pedido.estado === "PENDIENTE" ?  "bg-red-100" : pedido.estado === "EN_COCINA" ? "bg-yellow-100" : pedido.estado === "LISTO" ? "bg-green-100" : "bg-gray-100";*/

    const cocinarPedido = async () => {
        console.log("Cocinando Pedido......")
        const response = await api.post(`/api/cocinero/cocinar/${pedido.id}`);
        return response.data;
    }

    const entregarPedido = async () => {
        console.log("Entregando Pedido......");
        const response = await api.post(`/api/camarero/entregar/${pedido.id}`);
        return response.data;
    }

    const mutationCocinarPedido = useMutation({
        mutationFn: cocinarPedido,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al confirmar:", error);
        }
    });

    const mutationEntregarPedido = useMutation({
        mutationFn: entregarPedido,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al confirmar:", error);
        }
    });

    const mutationActualizarDemora = useMutation({
        mutationFn: async (minutosExtra: number) => {
            const response = await api.patch(`/api/rest/pedidos/${pedido.id}/demora`, { minutosExtra });
            return response.data as Pedido;
        },
        onSuccess: (pedidoActualizado) => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            toast.success(`Demora actualizada: ~${pedidoActualizado.minutosDemoraEstimada} min`);
        },
        onError: (error: unknown) => {
            toast.error(extraerMensajeError(error, 'No se pudo actualizar la demora'));
        },
    });

    const mutationCancelarPedido = useMutation({
        mutationFn: async () => {
            const response = await api.patch<Pedido>(`/api/rest/pedidos/${pedido.id}/cancelar`);
            return response.data;
        },
        onSuccess: () => {
            setMostrarConfirmarCancelar(false);
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            toast.success('Pedido cancelado');
        },
        onError: (error: unknown) => {
            toast.error(extraerMensajeError(error, 'No se pudo cancelar el pedido'));
        },
    });

    const generarPagoMutation = useMutation({
        mutationFn: () => pagarPedidoRequest(pedido.id),
        onSuccess: setEnlacePago,
        onError: (error: unknown) => {
            toast.error(extraerMensajeErrorPago(error));
        },
    });

    const mutationCerrarPedido = useMutation({
        mutationFn: async () => {
            if (pedido.numeroMesa != null) {
                const pedidosCerrados = await cerrarMesaRequest(pedido.numeroMesa);
                return { tipo: 'mesa' as const, pedidosCerrados };
            }
            const response = await api.patch<Pedido>(`/api/rest/pedidos/${pedido.id}/cerrar`);
            return { tipo: 'pedido' as const, pedidoCerrado: response.data };
        },
        onSuccess: (resultado) => {
            setMostrarCuenta(false);
            setEnlacePago(null);
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            if (pedido.numeroMesa != null) {
                queryClient.invalidateQueries({
                    queryKey: ['pedidos-activos-mesa', restauranteId, pedido.numeroMesa],
                });
            }
            toast.success(resultado.tipo === 'mesa'
                ? `Mesa #${pedido.numeroMesa} cobrada y cerrada (${resultado.pedidosCerrados.length} pedidos)`
                : `Pedido #${resultado.pedidoCerrado.id} cobrado y cerrado`);
        },
        onError: (error: unknown) => {
            toast.error(extraerMensajeError(error, 'No se pudo cerrar el pedido'));
        },
    });

    const handleEditarPedido = (idPedido: number) => {
        navigate(`/pedido/${idPedido}`);
    };
    const estilosPorEstado: Record<string, string> = {
        PENDIENTE: "bg-red-500 text-white",     // ¡ALERTA! Pedido nuevo que nadie está haciendo
        EN_COCINA: "bg-blue-500 text-white",    // EN PROCESO: Todo bajo control
        LISTO: "bg-green-500 text-white",       // ¡A ENTREGAR! Esperando al camarero
        // Agrega más si tienes otros estados (ej: CANCELADO, ENTREGADO)
    };

    // 2. BUSCAMOS EL COLOR (Si el estado no existe en el diccionario, usamos slate-800 por defecto)
    const pidioCuenta = cuentaSolicitada || pedido.cuentaSolicitada === true;
    const colorCabecera = pidioCuenta
        ? "bg-amber-600 text-white"
        : estilosPorEstado[pedido.estado] || "bg-slate-800 text-white";
    const estadoFormateado = pedido.estado
        .toLowerCase()
        .split('_')
        .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
        .join(' ');
    const puedeVerCuenta =
        user?.rolPrincipal === "ROLE_ADMIN"
        || user?.rolPrincipal === "ROLE_GERENTE"
        || user?.rolPrincipal === "ROLE_CAMARERO";
    const puedeGestionarPedido = puedeVerCuenta;
    const pedidoListo = pedido.estado === "LISTO" || pedido.estado === "ENTREGADO";
    const pedidoTerminal = pedido.estado === 'CANCELADO' || pedido.estado === 'CERRADO';
    const puedeCerrarPedido = pedido.numeroMesa != null
        ? pedidoListo
        : pedido.estado === 'LISTO';
    const puedeEnviarACocina = puedeGestionarPedido && pedido.estado === "PENDIENTE";
    const detallesCuenta = pedido.detalles.map((detalle) => {
        const subtotal = Number.isFinite(detalle.subtotal)
            ? detalle.subtotal
            : detalle.producto.precio * detalle.cantidad;
        return {
            ...detalle,
            subtotal,
            precioUnitario: detalle.cantidad > 0
                ? subtotal / detalle.cantidad
                : detalle.producto.precio,
        };
    });
    const totalCuenta = detallesCuenta.reduce((total, detalle) => total + detalle.subtotal, 0);
    const totalCuentaModal = pedido.numeroMesa != null ? totalMesa : totalCuenta;
    const puedeGenerarQR = pedido.numeroMesa != null
        ? pedidosPendientesDePagoMesa.length > 0
        : !pedido.pagado;
    const puedeConfirmarCierreMesa = pedido.numeroMesa == null
        || (!pedidosActivosMesaQuery.isLoading
            && !pedidosActivosMesaQuery.isFetching
            && !pedidosActivosMesaQuery.isError
            && pedidosActivosMesa.length > 0);
    const formatoDinero = (monto: number) => `$${monto.toFixed(2)}`;
    const copiarEnlacePago = async () => {
        try {
            await navigator.clipboard.writeText(enlacePago ?? '');
            toast.success('Link de pago copiado');
        } catch (error: unknown) {
            console.error('No se pudo copiar el link de pago:', error);
            toast.error('No se pudo copiar el link. Podés abrir el pago y copiarlo manualmente.');
        }
    };
    const horaInicioCocina = pedido.fechaEnCocina
        ? formatearHoraBuenosAires(pedido.fechaEnCocina)
        : null;

    return (
        <div className={`flex flex-col bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden transition-all hover:shadow-md`}>

            {/* 3. APLICAMOS EL COLOR DINÁMICO AQUÍ */}
            <div className={`${colorCabecera} flex min-h-14 flex-wrap items-center justify-between gap-2 px-3 py-2 transition-colors duration-300 sm:px-5`}>
                <div className="flex min-w-0 items-center gap-2">
                    {pedido.numeroMesa != null && (
                        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-white/80 bg-white px-2 py-1 text-[10px] font-extrabold tracking-wide text-slate-900 shadow-sm sm:px-2.5 sm:text-xs md:font-semibold">
                            <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                            #{pedido.numeroMesa}
                        </span>
                    )}
                </div>
                <span
                    role={pidioCuenta ? 'status' : undefined}
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm sm:px-3 sm:text-xs ${
                        pedido.pagado ? 'bg-emerald-100 text-emerald-800' : 'bg-white/25 text-white'
                    }`}
                >
                    {pedido.pagado ? 'Pagado' : pidioCuenta ? '💳 Pidió cuenta' : estadoFormateado}
                </span>
            </div>

            {/* LISTA DE PRODUCTOS */}
            <div className="flex flex-col flex-grow gap-3 px-4 pb-4 pt-1">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-slate-600">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="whitespace-nowrap">
                            {pedido.estado === 'EN_COCINA' && horaInicioCocina
                                ? `Desde ${horaInicioCocina} · `
                                : ''}
                            ~{pedido.minutosDemoraEstimada ?? 15} min
                        </span>
                    </div>
                    {puedeGestionarPedido && !pedidoTerminal && (
                        <button
                            type="button"
                            onClick={() => setMostrarConfirmarCancelar(true)}
                            aria-label="Cancelar pedido"
                            title="Cancelar pedido"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
                {pedido.detalles.map((detalle) => (
                    <div key={detalle.id} className="flex items-center gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <ProductoThumbnail
                            key={detalle.producto?.imagenUrl ?? 'sin-imagen'}
                            imagenUrl={detalle.producto?.imagenUrl}
                            nombre={detalle.producto?.nombre ?? 'Producto'}
                        />

                        <div className="flex-1 flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                {/* LA CANTIDAD */}
                                <span className="rounded-lg bg-slate-100 px-3 py-1 text-base font-bold text-slate-700">
                                    {detalle.cantidad}x
                                </span>
                                <h2 className="text-base font-bold leading-tight text-slate-800 md:font-semibold">
                                    {detalle.producto.nombre}
                                </h2>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* BOTONERA */}
            <div className="mt-auto flex flex-col gap-2 border-t border-slate-100 bg-slate-50 p-4">
                {puedeGestionarPedido && (
                    <div className="flex items-center gap-2">
                        {puedeVerCuenta && pedidoListo && (
                            <button
                                type="button"
                                onClick={() => {
                                    setEnlacePago(null);
                                    setMostrarCuenta(true);
                                }}
                                className={`h-11 flex-1 whitespace-nowrap rounded-xl px-3 text-sm font-bold md:font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5 ${pidioCuenta
                                        ? 'bg-amber-600 text-white hover:bg-amber-700'
                                        : 'bg-slate-900 text-white hover:bg-slate-800'
                                    }`}
                            >
                                <ReceiptText className="h-4 w-4 shrink-0" />
                                {pedido.pagado ? 'Entregado / Cerrar' : 'Cobrar / Cerrar'}
                            </button>
                        )}
                        {puedeEnviarACocina && (
                            <button
                                className="h-11 flex-1 whitespace-nowrap rounded-xl bg-orange-500 px-3 text-sm font-bold md:font-semibold text-white shadow-sm transition-transform flex items-center justify-center gap-1.5 active:scale-95 hover:bg-orange-600"
                                onClick={() => mutationCocinarPedido.mutate()}
                            >
                                <ChefHat className="h-4 w-4" />
                                A Cocina
                            </button>
                        )}
                        <button
                            className={`h-11 whitespace-nowrap rounded-xl bg-blue-500 text-sm font-bold md:font-semibold text-white shadow-sm transition-transform flex items-center justify-center gap-1.5 active:scale-95 hover:bg-blue-600 ${pedido.estado === 'EN_COCINA' ? 'w-full' : 'shrink-0 px-3.5'
                                }`}
                            onClick={() => handleEditarPedido(pedido.id)}
                        >
                            Editar
                        </button>
                    </div>
                )}

                <div className="grid gap-2">
                    {(user?.rolPrincipal === "ROLE_ADMIN" || user?.rolPrincipal === "ROLE_COCINERO") && pedido.estado === "EN_COCINA" && (
                        <>
                            <div className="flex gap-2">
                                {[5, 10].map((minutos) => (
                                    <button
                                        key={minutos}
                                        type="button"
                                        disabled={mutationActualizarDemora.isPending}
                                        className="h-11 flex-1 whitespace-nowrap rounded-xl bg-amber-100 px-3 text-sm font-bold text-amber-900 transition-colors flex items-center justify-center gap-1.5 hover:bg-amber-200 disabled:opacity-50"
                                        onClick={() => mutationActualizarDemora.mutate(minutos)}
                                    >
                                        +{minutos} min
                                    </button>
                                ))}
                            </div>
                            <button
                                className="h-11 whitespace-nowrap rounded-xl bg-green-500 px-4 text-sm font-bold text-white shadow-sm transition-transform flex items-center justify-center gap-1.5 active:scale-95 hover:bg-green-600"
                                onClick={() => mutationEntregarPedido.mutate()}
                            >
                                Llamar Camarero
                            </button>
                        </>
                    )}
                </div>
            </div>

            {mostrarCuenta && (
                <div
                    className="fixed inset-0 z-50 bg-slate-950/60 p-4 flex items-center justify-center"
                    onClick={() => setMostrarCuenta(false)}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`cuenta-pedido-${pedido.id}`}
                        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 p-5">
                            <div>
                                <h2 id={`cuenta-pedido-${pedido.id}`} className="text-xl font-black text-slate-900">
                                    {pedido.numeroMesa != null
                                        ? `Cuenta · Mesa #${pedido.numeroMesa}`
                                        : `Cuenta · Pedido #${pedido.id}`}
                                </h2>
                                {pedido.numeroMesa != null && (
                                    <p className="text-sm text-slate-500">
                                        {pedidosActivosMesaQuery.isLoading
                                            ? 'Cargando pedidos activos...'
                                            : pedidosActivosMesaQuery.isError
                                                ? 'No se pudo cargar el total de la mesa'
                                                : `Incluye ${pedidosActivosMesa.length} pedidos activos`}
                                    </p>
                                )}
                            </div>
                            <button
                                type="button"
                                aria-label="Cerrar cuenta"
                                onClick={() => setMostrarCuenta(false)}
                                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </header>
                        <div className="flex min-h-0 flex-1 flex-col p-5">
                            <div className="min-h-0 flex-1 overflow-y-auto">
                                <div className="space-y-3">
                                {pedido.numeroMesa != null ? (
                                    pedidosActivosMesaQuery.isLoading ? (
                                        <p className="text-sm text-slate-500">Calculando la cuenta de la mesa...</p>
                                    ) : pedidosActivosMesaQuery.isError ? (
                                        <p role="alert" className="text-sm text-red-600">
                                            No se pudo consultar la cuenta completa de esta mesa.
                                        </p>
                                    ) : pedidosPendientesDePagoMesa.map((pedidoActivo) => (
                                        <div key={pedidoActivo.id} className="space-y-2 border-b border-slate-100 pb-3 last:border-0">
                                            <h3 className="text-sm font-bold text-slate-800">
                                                Pedido #{pedidoActivo.id}
                                            </h3>
                                            {pedidoActivo.detalles.map((detalle) => (
                                                <div key={detalle.id} className="flex justify-between gap-4 text-sm">
                                                    <div>
                                                        <p className="font-semibold text-slate-700">
                                                            {detalle.cantidad} x {detalle.nombreProducto}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            Unitario: {formatoDinero(obtenerPrecioUnitarioMesa(detalle))}
                                                        </p>
                                                    </div>
                                                    <span className="whitespace-nowrap font-semibold text-slate-800">
                                                        {formatoDinero(obtenerSubtotalDetalleMesa(detalle))}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ))
                                ) : detallesCuenta.map((detalle) => (
                                    <div key={detalle.id} className="flex justify-between gap-4 text-sm">
                                        <div>
                                            <p className="font-bold text-slate-800">
                                                {detalle.cantidad} x {detalle.producto.nombre}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Unitario: {formatoDinero(detalle.precioUnitario)}
                                            </p>
                                        </div>
                                        <span className="whitespace-nowrap font-semibold text-slate-800">
                                            {formatoDinero(detalle.subtotal)}
                                        </span>
                                    </div>
                                ))}
                                </div>
                            </div>
                            <div className="mt-5 flex shrink-0 items-center justify-between border-t-2 border-dashed border-slate-300 pt-4">
                                <span className="font-bold text-slate-600">
                                    {pedido.numeroMesa != null
                                        ? `Total mesa (${pedidosPendientesDePagoMesa.length} pendientes)`
                                        : 'Total en efectivo'}
                                </span>
                                <span className="text-2xl font-black text-slate-900">
                                    {formatoDinero(totalCuentaModal)}
                                </span>
                            </div>
                            {puedeCerrarPedido && puedeGenerarQR && (
                                <div className="mt-4 shrink-0 space-y-3">
                                    <button
                                        type="button"
                                        disabled={generarPagoMutation.isPending}
                                        onClick={() => {
                                            setEnlacePago(null);
                                            if (user?.rolPrincipal === 'ROLE_ADMIN'
                                                && estadoMercadoPagoQuery.data?.conectado === false) {
                                                toast.error(
                                                    estadoMercadoPagoQuery.data.error
                                                        ?? 'No se pudo iniciar el pago. Intentá nuevamente.'
                                                );
                                                return;
                                            }
                                            generarPagoMutation.mutate();
                                        }}
                                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        <QrCode className="h-4 w-4" />
                                        {generarPagoMutation.isPending
                                            ? 'Preparando pago...'
                                            : 'Generar QR de Mercado Pago'}
                                    </button>
                                </div>
                            )}
                        </div>
                        <footer className="shrink-0 border-t border-slate-100 bg-slate-50 p-4">
                            <div className="flex flex-col gap-2 sm:flex-row">
                                <button
                                    type="button"
                                    disabled={mutationCerrarPedido.isPending}
                                    onClick={() => setMostrarCuenta(false)}
                                    className="min-h-11 flex-1 rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 transition-colors hover:bg-white disabled:opacity-50"
                                >
                                    Volver
                                </button>
                                {puedeCerrarPedido && (
                                    <button
                                        type="button"
                                        disabled={mutationCerrarPedido.isPending || !puedeConfirmarCierreMesa}
                                        onClick={() => mutationCerrarPedido.mutate()}
                                        className="min-h-11 flex-1 rounded-xl bg-emerald-700 px-4 font-bold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {mutationCerrarPedido.isPending
                                            ? pedido.numeroMesa != null ? 'Cerrando mesa...' : 'Cerrando pedido...'
                                            : pedido.numeroMesa != null
                                                ? pedido.pagado
                                                    ? 'Confirmar entrega y cerrar mesa'
                                                    : 'Confirmar cobro y cerrar mesa'
                                                : pedido.pagado
                                                    ? 'Confirmar entrega y cerrar pedido'
                                                    : 'Confirmar cobro y cerrar pedido'}
                                    </button>
                                )}
                            </div>
                        </footer>
                    </section>
                </div>
            )}

            {enlacePago && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4"
                    onClick={() => setEnlacePago(null)}
                >
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={`qr-pago-${pedido.id}`}
                        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="mb-5 flex items-start justify-between gap-3 text-left">
                            <div>
                                <h2 id={`qr-pago-${pedido.id}`} className="text-xl font-black text-slate-900">
                                    {pedido.numeroMesa != null
                                        ? `Mesa #${pedido.numeroMesa}`
                                        : `Pedido #${pedido.id}`}
                                </h2>
                                <p className="mt-1 text-lg font-bold text-slate-700">
                                    Total: {formatoDinero(totalCuentaModal)}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Cerrar QR de pago"
                                onClick={() => setEnlacePago(null)}
                                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </header>
                        <div className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-slate-200 bg-white p-3">
                            <QRCodeCanvas value={enlacePago} size={280} level="H" includeMargin />
                        </div>
                        <p className="mt-4 text-sm text-slate-500">
                            Escaneá el código para pagar con Mercado Pago.
                        </p>
                        <div className="mt-5 flex gap-3">
                            <button
                                type="button"
                                onClick={() => void copiarEnlacePago()}
                                className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                            >
                                Copiar link
                            </button>
                            <button
                                type="button"
                                onClick={() => setEnlacePago(null)}
                                className="min-h-11 flex-1 rounded-xl bg-slate-900 px-4 font-bold text-white transition-colors hover:bg-slate-800"
                            >
                                Cerrar
                            </button>
                        </div>
                    </section>
                </div>
            )}

            {mostrarConfirmarCancelar && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4"
                    onClick={() => {
                        if (!mutationCancelarPedido.isPending) setMostrarConfirmarCancelar(false);
                    }}
                >
                    <section
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby={`cancelar-pedido-${pedido.id}`}
                        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h2 id={`cancelar-pedido-${pedido.id}`} className="text-lg font-extrabold text-slate-900">
                            Cancelar pedido
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            ¿Confirmás la cancelación? La mesa quedará libre cuando no tenga otros pedidos activos.
                        </p>
                        <div className="mt-5 flex gap-2">
                            <button
                                type="button"
                                disabled={mutationCancelarPedido.isPending}
                                onClick={() => setMostrarConfirmarCancelar(false)}
                                className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 font-semibold text-slate-700 disabled:opacity-50"
                            >
                                Volver
                            </button>
                            <button
                                type="button"
                                disabled={mutationCancelarPedido.isPending}
                                onClick={() => mutationCancelarPedido.mutate()}
                                className="min-h-11 flex-1 rounded-xl bg-red-700 px-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {mutationCancelarPedido.isPending ? 'Cancelando...' : 'Confirmar cancelación'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}

export default PedidoCard