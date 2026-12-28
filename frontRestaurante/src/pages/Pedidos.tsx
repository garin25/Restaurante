import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer'; // <-- EL SENSOR
import type {
    Pedido,
    PedidoSeguimientoMesa,
    SolicitudCuentaEfectivo,
} from '../interfaces/pedido.interface';
import FilterBar, { type FilterBarOption } from '../components/FilterBar';
import PedidoCard from '../components/PedidoCard';
import PedidoCardSkeleton from '../components/PedidoCardSkeleton';
import { useAuth } from '../context/AuthContext';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';
import { consultaPedidos } from '../api/consultas';
import { Bell, BellRing } from 'lucide-react';
import {
    activarNotificacionesPush,
    desactivarNotificacionesPush,
    obtenerSuscripcionPush,
} from '../utils/pushNotifications';

const obtenerClaveMesa = (sesionMesaId?: string | null, numeroMesa?: number | null) => {
    if (numeroMesa != null) return `mesa:${numeroMesa}`;
    if (sesionMesaId) return `sesion:${sesionMesaId}`;
    return null;
};

const ESTADOS_CUENTA_CERRADA = new Set(['COBRADO', 'PAGADO', 'CERRADO', 'CANCELADO']);
type FiltroPedidos = 'TODOS' | 'PENDIENTES' | 'CUENTA' | 'LISTOS';

interface PaginaPedidos {
    content: Pedido[];
    last: boolean;
}

const Pedidos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [filtroActivo, setFiltroActivo] = useState<FiltroPedidos>('TODOS');
    const [pushActivo, setPushActivo] = useState(false);
    const [pushCargando, setPushCargando] = useState(false);
    const [mesasConCuentaSolicitada, setMesasConCuentaSolicitada] = useState<Set<string>>(
        () => new Set()
    );
    const alertasCuentaMostradas = useRef(new Set<string>());
    const alertasCierreMesaMostradas = useRef(new Set<string>());
    const esRolInterno = ['ROLE_CAMARERO', 'ROLE_COCINERO', 'ROLE_ADMIN'].includes(
        user?.rolPrincipal ?? ''
    );

    useEffect(() => {
        if (!esRolInterno) return;

        let cancelado = false;
        void obtenerSuscripcionPush()
            .then((subscription) => {
                const permisoConcedido = 'Notification' in window
                    && Notification.permission === 'granted';
                if (!cancelado) setPushActivo(subscription !== null && permisoConcedido);
            })
            .catch((error: unknown) => {
                console.error('No se pudo consultar el estado de las notificaciones Push:', error);
            });

        return () => {
            cancelado = true;
        };
    }, [esRolInterno]);

    const alternarNotificacionesPush = async () => {
        setPushCargando(true);
        try {
            if (pushActivo) {
                await desactivarNotificacionesPush();
                setPushActivo(false);
                toast.success('Alertas desactivadas en este dispositivo');
            } else {
                await activarNotificacionesPush();
                setPushActivo(true);
                toast.success('Alertas activadas en este dispositivo');
            }
        } catch (error: unknown) {
            toast.error(error instanceof Error ? error.message : 'No se pudieron actualizar las alertas.');
        } finally {
            setPushCargando(false);
        }
    };

    // 1. Configuramos el "Sensor de Fondo"
    const { ref: sensorRef, inView } = useInView({
        threshold: 0.1, // Se activa cuando el sensor es 10% visible
    });

    // 2. Cambiamos useQuery por useInfiniteQuery (aislando la queryKey por restauranteId)
    const {
        data,
        isLoading,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage
    } = useInfiniteQuery(consultaPedidos(user?.restauranteId));

    // 3. El Efecto Gatillo: Si el sensor es visible y hay más páginas, pedimos más
    useEffect(() => {
        if (inView && hasNextPage) {
            fetchNextPage();
        }
    }, [inView, hasNextPage, fetchNextPage]);

    const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

    const pedidosCargados: Pedido[] = (data?.pages.flatMap((page) => page.content) ?? [])
        .filter((pedido) => pedido.estado !== 'CERRADO' && pedido.estado !== 'CANCELADO');
    const tieneCuentaSolicitada = (pedido: Pedido) => {
        const claveMesa = obtenerClaveMesa(pedido.sesionMesaId, pedido.numeroMesa);
        return pedido.cuentaSolicitada === true
            || (claveMesa != null && mesasConCuentaSolicitada.has(claveMesa));
    };
    const obtenerPrioridadCamarero = (pedido: Pedido): number => {
        if (pedido.estado === 'PENDIENTE') return 0;
        if (tieneCuentaSolicitada(pedido)) return 1;
        if (pedido.estado === 'ENTREGADO' || pedido.estado === 'LISTO') return 2;
        if (pedido.estado === 'EN_COCINA') return 3;
        return 4;
    };
    const pedidosVisibles = user?.rolPrincipal === 'ROLE_COCINERO'
        ? pedidosCargados.filter((pedido) => pedido.estado === 'EN_COCINA')
        : user?.rolPrincipal === 'ROLE_CAMARERO' || user?.rolPrincipal === 'ROLE_ADMIN'
            ? pedidosCargados
                .map((pedido, index) => ({ pedido, index }))
                .sort((a, b) =>
                    obtenerPrioridadCamarero(a.pedido) - obtenerPrioridadCamarero(b.pedido)
                    || a.index - b.index
                )
                .map(({ pedido }) => pedido)
            : pedidosCargados;

    const pedidosPorFiltro: Record<FiltroPedidos, Pedido[]> = {
            TODOS: pedidosVisibles,
            PENDIENTES: pedidosVisibles.filter((pedido) => pedido.estado === 'PENDIENTE'),
            CUENTA: pedidosVisibles.filter(tieneCuentaSolicitada),
            LISTOS: pedidosVisibles.filter(
                (pedido) => pedido.estado === 'LISTO' || pedido.estado === 'ENTREGADO'
            ),
    };
    const filtros: FilterBarOption<FiltroPedidos>[] = [
            { id: 'TODOS', label: 'Todos' },
            { id: 'PENDIENTES', label: 'Pendientes' },
            { id: 'CUENTA', label: 'Cuenta' },
            { id: 'LISTOS', label: 'Listos' },
    ];

    useEffect(() => {
        if (!user?.restauranteId) return;

        const queryKeyActual = ['pedidos', user.restauranteId];

        const stompClient = new Client({
            webSocketFactory: () => new SockJS(`${baseUrl}/ws-restaurante`),

            onConnect: () => {
                console.log(`🔌 Conectado al canal del Restaurante #${user.restauranteId}`);

                stompClient.subscribe(`/topic/restaurante/${user.restauranteId}/pedidos`, (mensaje) => {

                    const pedidoActualizado: Pedido = JSON.parse(mensaje.body);
                    const claveMesa = obtenerClaveMesa(
                        pedidoActualizado.sesionMesaId,
                        pedidoActualizado.numeroMesa
                    );
                    if (ESTADOS_CUENTA_CERRADA.has(pedidoActualizado.estado)) {
                        if (claveMesa) {
                            alertasCuentaMostradas.current.delete(claveMesa);
                            setMesasConCuentaSolicitada((prev) => {
                                if (!prev.has(claveMesa)) return prev;
                                const siguiente = new Set(prev);
                                siguiente.delete(claveMesa);
                                return siguiente;
                            });
                        }
                    }
                    if (pedidoActualizado.estado === 'PENDIENTE' && claveMesa) {
                        alertasCierreMesaMostradas.current.delete(claveMesa);
                    }

                    const cacheInfinita = queryClient.getQueryData<InfiniteData<PaginaPedidos, number>>(
                        queryKeyActual
                    );
                    const todosLosPedidosCargados = cacheInfinita?.pages.flatMap((page) => page.content) ?? [];
                    const pedidoAnterior = todosLosPedidosCargados.find((p: Pedido) => p.id === pedidoActualizado.id);
                    const nuevaSolicitudCuenta = pedidoActualizado.cuentaSolicitada === true
                        && !pedidoAnterior?.cuentaSolicitada;
                    let notificarSolicitudCuenta = false;

                    if (pedidoActualizado.cuentaSolicitada && claveMesa) {
                        setMesasConCuentaSolicitada((prev) => new Set(prev).add(claveMesa));
                        if (nuevaSolicitudCuenta && !alertasCuentaMostradas.current.has(claveMesa)) {
                            alertasCuentaMostradas.current.add(claveMesa);
                            notificarSolicitudCuenta = true;
                            toast(
                                `Mesa #${pedidoActualizado.numeroMesa ?? '—'} pide la cuenta en efectivo`,
                                {
                                    icon: '💵',
                                    duration: 8000,
                                    style: { borderRadius: '10px', background: '#064e3b', color: '#fff' },
                                }
                            );
                        }
                    }

                    let notificarCierreMesa = false;
                    if (
                        pedidoActualizado.estado === 'CERRADO'
                        && claveMesa
                        && !alertasCierreMesaMostradas.current.has(claveMesa)
                    ) {
                        alertasCierreMesaMostradas.current.add(claveMesa);
                        notificarCierreMesa = true;
                        toast(`Mesa #${pedidoActualizado.numeroMesa ?? '—'} cobrada y cerrada`, {
                            icon: '✅',
                            duration: 6000,
                        });
                    }

                    if (pedidoActualizado.numeroMesa != null) {
                        const queryKeyMesa = [
                            'pedidos-activos-mesa',
                            String(user.restauranteId),
                            pedidoActualizado.numeroMesa,
                        ];
                        const pedidoSeguimiento: PedidoSeguimientoMesa = {
                            id: pedidoActualizado.id,
                            estado: pedidoActualizado.estado,
                            minutosDemoraEstimada: pedidoActualizado.minutosDemoraEstimada,
                            precioFinal: pedidoActualizado.precioFinal,
                            cuentaSolicitada: pedidoActualizado.cuentaSolicitada,
                            pagado: pedidoActualizado.pagado ?? false,
                            detalles: pedidoActualizado.detalles.map((detalle) => ({
                                id: detalle.id,
                                cantidad: detalle.cantidad,
                                nombreProducto: detalle.producto.nombre,
                                precioUnitario: detalle.producto.precio,
                                subtotal: detalle.subtotal,
                            })),
                        };
                        queryClient.setQueryData<PedidoSeguimientoMesa[]>(queryKeyMesa, (prev = []) => {
                            if (
                                pedidoActualizado.estado === 'CANCELADO'
                                || pedidoActualizado.estado === 'CERRADO'
                            ) {
                                return prev.filter((pedido) => pedido.id !== pedidoActualizado.id);
                            }
                            const existe = prev.some((pedido) => pedido.id === pedidoActualizado.id);
                            return existe
                                ? prev.map((pedido) =>
                                    pedido.id === pedidoActualizado.id ? pedidoSeguimiento : pedido
                                )
                                : [pedidoSeguimiento, ...prev];
                        });
                    }

                    if (notificarSolicitudCuenta || notificarCierreMesa || (!nuevaSolicitudCuenta && pedidoActualizado.estado !== 'CERRADO')) {
                        const sonido = new Audio('./media/notification.mp3');
                        sonido.play().catch(() => console.log("El navegador bloqueó el audio inicial"));
                    }

                    if (!nuevaSolicitudCuenta && pedidoActualizado.estado !== 'CERRADO') {
                        if (!pedidoAnterior) {
                            toast.success(`¡Nuevo pedido #${pedidoActualizado.id} recibido!`, { icon: '🔔' });
                        } else if (pedidoAnterior.estado !== pedidoActualizado.estado) {
                            const estadoLegible = pedidoActualizado.estado.replace('_', ' ');
                            toast(`Pedido #${pedidoActualizado.id}: ${estadoLegible}`, {
                                icon: '🔄',
                                style: { borderRadius: '10px', background: '#333', color: '#fff' }
                            });
                        } else {
                            // Se disparó porque el camarero editó los platos/cantidades del pedido
                            toast(`¡Atención! Pedido #${pedidoActualizado.id} modificado`, {
                                icon: '✏️',
                                style: { borderRadius: '10px', background: '#b45309', color: '#fff' }
                            });
                        }
                    }

                    // --- ACTUALIZACIÓN DE LA CACHÉ INFINITA ---
                    queryClient.setQueryData<InfiniteData<PaginaPedidos, number>>(queryKeyActual, (oldData) => {
                        if (!oldData) return oldData;

                        const pedidoExisteEnCache = oldData.pages.some((page) =>
                            page.content.some((p) => p.id === pedidoActualizado.id)
                        );

                        if (pedidoExisteEnCache) {
                            return {
                                ...oldData,
                                pages: oldData.pages.map((page) => ({
                                    ...page,
                                    content: page.content.map((p) =>
                                        p.id === pedidoActualizado.id ? pedidoActualizado : p
                                    )
                                }))
                            };
                        } else {
                            const nuevasPaginas = [...oldData.pages];
                            nuevasPaginas[0] = {
                                ...nuevasPaginas[0],
                                content: [pedidoActualizado, ...nuevasPaginas[0].content]
                            };

                            return {
                                ...oldData,
                                pages: nuevasPaginas
                            };
                        }
                    });
                });

                stompClient.subscribe(`/topic/restaurante/${user.restauranteId}/alertas`, (mensaje) => {
                    const alerta: SolicitudCuentaEfectivo = JSON.parse(mensaje.body);
                    if (alerta.tipo === 'SOLICITUD_CUENTA_EFECTIVO') {
                        const claveMesa = obtenerClaveMesa(alerta.sesionMesaId, alerta.numeroMesa);
                        if (claveMesa) {
                            setMesasConCuentaSolicitada((prev) => new Set(prev).add(claveMesa));
                        }
                        toast(alerta.mensaje, {
                            icon: '💵',
                            duration: 8000,
                            style: { borderRadius: '10px', background: '#064e3b', color: '#fff' },
                        });
                    }
                });
            },
            onStompError: (frame) => console.error('❌ Error de STOMP:', frame),
        });

        stompClient.activate();

        return () => {
            if (stompClient.active) stompClient.deactivate();
        };
    }, [queryClient, user?.restauranteId, baseUrl]);

    return (
        <div className="flex min-h-full flex-col px-3 pb-3 pt-4 sm:px-4 sm:pb-4 md:px-0 md:pb-6 md:pt-2">
            <header className="mb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl md:font-semibold">
                            Panel de Comandas
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">Seguimiento de pedidos en tiempo real.</p>
                    </div>
                    {esRolInterno && (
                        <button
                            type="button"
                            onClick={() => void alternarNotificacionesPush()}
                            disabled={pushCargando}
                            aria-pressed={pushActivo}
                            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                                pushActivo
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            {pushActivo
                                ? <BellRing className="h-4 w-4" aria-hidden="true" />
                                : <Bell className="h-4 w-4" aria-hidden="true" />}
                            {pushCargando ? 'Actualizando…' : pushActivo ? 'Alertas activas' : 'Activar alertas'}
                        </button>
                    )}
                </div>
            </header>

            <FilterBar
                ariaLabel="Filtrar comandas por estado"
                options={filtros.map((filtro) => ({
                    ...filtro,
                    count: pedidosPorFiltro[filtro.id].length,
                }))}
                selected={filtroActivo}
                onSelect={setFiltroActivo}
                className="-mx-6 mb-6 px-3 sm:-mx-7 sm:px-7 md:-mx-8 md:px-8"
            />

            {isLoading && (
                <div
                    aria-label="Cargando pedidos"
                    className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
                >
                    {[0, 1, 2].map((item) => <PedidoCardSkeleton key={item} />)}
                </div>
            )}

            {data && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {pedidosPorFiltro[filtroActivo].map((pedido) => (
                        <PedidoCard
                            key={pedido.id}
                            pedido={pedido}
                            cuentaSolicitada={tieneCuentaSolicitada(pedido)}
                        />
                    ))}
                    {pedidosPorFiltro[filtroActivo].length === 0 && !isLoading && (
                        <p className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                            No hay pedidos en este filtro.
                        </p>
                    )}
                </div>
            )}

            {/* 4. EL SENSOR INVISIBLE */}
            {/* Este div está al fondo. Cuando aparece en pantalla, dispara la carga */}
            <div ref={sensorRef} className="w-full h-20 flex items-center justify-center mt-6">
                {isFetchingNextPage && (
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                )}
                {!hasNextPage && (data?.pages[0]?.content.length ?? 0) > 0 && (
                    <p className="text-slate-400 text-sm">No hay más pedidos para mostrar.</p>
                )}
            </div>
        </div>
    );
};

export default Pedidos;