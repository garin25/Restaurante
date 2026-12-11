import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer'; // <-- EL SENSOR
import type { Pedido, SolicitudCuentaEfectivo } from '../interfaces/pedido.interface';
import PedidoCard from '../components/PedidoCard';
import PedidoCardSkeleton from '../components/PedidoCardSkeleton';
import { useAuth } from '../context/AuthContext';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';
import { consultaPedidos } from '../api/consultas';

const obtenerClaveMesa = (sesionMesaId?: string | null, numeroMesa?: number | null) => {
    if (sesionMesaId) return `sesion:${sesionMesaId}`;
    if (numeroMesa != null) return `mesa:${numeroMesa}`;
    return null;
};

const ESTADOS_CUENTA_CERRADA = new Set(['COBRADO', 'PAGADO', 'CERRADO', 'CANCELADO']);
type FiltroPedidos = 'TODOS' | 'PENDIENTES' | 'CUENTA' | 'LISTOS';

const Pedidos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [filtroActivo, setFiltroActivo] = useState<FiltroPedidos>('TODOS');
    const [mesasConCuentaSolicitada, setMesasConCuentaSolicitada] = useState<Set<string>>(
        () => new Set()
    );
    const alertasCuentaMostradas = useRef(new Set<string>());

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

    const pedidosCargados: Pedido[] = data?.pages.flatMap((page) => page.content) ?? [];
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
    const filtros: { id: FiltroPedidos; etiqueta: string }[] = [
            { id: 'TODOS', etiqueta: 'Todos' },
            { id: 'PENDIENTES', etiqueta: 'Pendientes' },
            { id: 'CUENTA', etiqueta: 'Cuenta' },
            { id: 'LISTOS', etiqueta: 'Listos' },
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
                    if (ESTADOS_CUENTA_CERRADA.has(pedidoActualizado.estado)) {
                        const claveMesa = obtenerClaveMesa(
                            pedidoActualizado.sesionMesaId,
                            pedidoActualizado.numeroMesa
                        );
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

                    const cacheInfinita = queryClient.getQueryData<any>(queryKeyActual);
                    const todosLosPedidosCargados = cacheInfinita?.pages.flatMap((page: any) => page.content) || [];
                    const pedidoAnterior = todosLosPedidosCargados.find((p: Pedido) => p.id === pedidoActualizado.id);
                    const claveMesa = obtenerClaveMesa(
                        pedidoActualizado.sesionMesaId,
                        pedidoActualizado.numeroMesa
                    );

                    if (pedidoActualizado.cuentaSolicitada && claveMesa) {
                        setMesasConCuentaSolicitada((prev) => new Set(prev).add(claveMesa));
                        if (!pedidoAnterior?.cuentaSolicitada && !alertasCuentaMostradas.current.has(claveMesa)) {
                            alertasCuentaMostradas.current.add(claveMesa);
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

                    // --- LÓGICA DE NOTIFICACIONES ---
                    const sonido = new Audio('./media/notification.mp3');
                    sonido.play().catch(() => console.log("El navegador bloqueó el audio inicial"));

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

                    // --- ACTUALIZACIÓN DE LA CACHÉ INFINITA ---
                    queryClient.setQueryData(queryKeyActual, (oldData: any) => {
                        if (!oldData) return oldData;

                        const pedidoExisteEnCache = oldData.pages.some((page: any) =>
                            page.content.some((p: Pedido) => p.id === pedidoActualizado.id)
                        );

                        if (pedidoExisteEnCache) {
                            return {
                                ...oldData,
                                pages: oldData.pages.map((page: any) => ({
                                    ...page,
                                    content: page.content.map((p: Pedido) =>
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
        <div className="flex min-h-full flex-col -mt-3 p-3 pt-6 sm:p-4 sm:pt-7 md:-mt-8 md:p-6 md:pt-14">
            <header className="mb-4">
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    Panel de Comandas
                </h1>
                <p className="mt-1 text-sm text-slate-500">Seguimiento de pedidos en tiempo real.</p>
            </header>

            <nav
                aria-label="Filtrar comandas por estado"
                className="sticky top-0 z-30 -mx-6 mb-6 flex flex-nowrap justify-between gap-1.5 border-b border-slate-200/70 bg-slate-50/95 px-3 py-2.5 backdrop-blur-md sm:-mx-7 sm:px-7 md:-mx-14 md:px-14"
            >
                {filtros.map((filtro) => (
                    <button
                        key={filtro.id}
                        type="button"
                        aria-pressed={filtroActivo === filtro.id}
                        onClick={() => setFiltroActivo(filtro.id)}
                        className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                            filtroActivo === filtro.id
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                    >
                        {filtro.etiqueta}
                        <span
                            className={`rounded-full px-1 py-0.5 text-[10px] leading-none font-bold ${
                                filtroActivo === filtro.id
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                            {pedidosPorFiltro[filtro.id].length}
                        </span>
                    </button>
                ))}
            </nav>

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