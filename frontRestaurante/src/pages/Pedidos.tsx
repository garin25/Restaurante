import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer'; // <-- EL SENSOR
import { api } from '../api/axiosConfig';
import type { Pedido, SolicitudCuentaEfectivo } from '../interfaces/pedido.interface';
import PedidoCard from '../components/PedidoCard';
import { useAuth } from '../context/AuthContext';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';

const obtenerClaveMesa = (sesionMesaId?: string | null, numeroMesa?: number | null) => {
    if (sesionMesaId) return `sesion:${sesionMesaId}`;
    if (numeroMesa != null) return `mesa:${numeroMesa}`;
    return null;
};

const ESTADOS_CUENTA_CERRADA = new Set(['COBRADO', 'PAGADO', 'CERRADO', 'CANCELADO']);

const Pedidos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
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
    } = useInfiniteQuery({
        queryKey: ['pedidos', user?.restauranteId],
        enabled: !!user?.restauranteId, // No dispara la petición hasta tener el restauranteId
        queryFn: async ({ pageParam = 0 }) => {
            const res = await api.get(`/api/rest/pedidos?page=${pageParam}&size=10`);
            return res.data;
        },
        getNextPageParam: (lastPage, allPages) => {
            if (lastPage.last) {
                return undefined;
            }
            return allPages.length;
        },
        initialPageParam: 0,
    });

    // 3. El Efecto Gatillo: Si el sensor es visible y hay más páginas, pedimos más
    useEffect(() => {
        if (inView && hasNextPage) {
            fetchNextPage();
        }
    }, [inView, hasNextPage, fetchNextPage]);

    const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

    const pedidosCargados: Pedido[] = data?.pages.flatMap((page) => page.content) ?? [];
    const obtenerPrioridadCamarero = (pedido: Pedido): number => {
        const claveMesa = obtenerClaveMesa(pedido.sesionMesaId, pedido.numeroMesa);
        const pidioCuenta =
            pedido.cuentaSolicitada === true ||
            (claveMesa != null && mesasConCuentaSolicitada.has(claveMesa));

        if (pedido.estado === 'PENDIENTE') return 0;
        if (pidioCuenta) return 1;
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
        <div className="p-4 md:p-6 flex flex-col h-full">
            <h1 className='text-2xl font-bold mb-6 text-slate-800'>
                Panel de Comandas
            </h1>

            {isLoading && <p>Cargando primeros pedidos...</p>}

            {data && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {pedidosVisibles.map((pedido) => (
                        <PedidoCard
                            key={pedido.id}
                            pedido={pedido}
                            cuentaSolicitada={pedido.cuentaSolicitada === true
                                || mesasConCuentaSolicitada.has(
                                    obtenerClaveMesa(pedido.sesionMesaId, pedido.numeroMesa) ?? ''
                                )}
                        />
                    ))}
                </div>
            )}

            {/* 4. EL SENSOR INVISIBLE */}
            {/* Este div está al fondo. Cuando aparece en pantalla, dispara la carga */}
            <div ref={sensorRef} className="w-full h-20 flex items-center justify-center mt-6">
                {isFetchingNextPage && (
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                )}
                {!hasNextPage && data?.pages[0].content.length > 0 && (
                    <p className="text-slate-400 text-sm">No hay más pedidos para mostrar.</p>
                )}
            </div>
        </div>
    );
};

export default Pedidos;