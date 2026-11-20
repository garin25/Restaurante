import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useInView } from 'react-intersection-observer'; // <-- EL SENSOR
import { api } from '../api/axiosConfig';
import type { Pedido } from '../interfaces/pedido.interface';
import PedidoCard from '../components/PedidoCard';
import { PedidoClienteCard } from '../components/PedidoClienteCard';
import { useAuth } from '../context/AuthContext';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';

const Pedidos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    // 1. Configuramos el "Sensor de Fondo"
    const { ref: sensorRef, inView } = useInView({
        threshold: 0.1, // Se activa cuando el sensor es 10% visible
    });

    // 2. Cambiamos useQuery por useInfiniteQuery
    const {
        data,
        isLoading,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage
    } = useInfiniteQuery({
        queryKey: ['pedidos'],
        // pageParam arranca en 0 (la primera página de Spring Boot)
        queryFn: async ({ pageParam = 0 }) => {
            const res = await api.get(`/api/rest/pedidos?page=${pageParam}&size=10`);
            return res.data; 
        },
        // TanStack nos pide que le enseñemos a calcular cuál es la siguiente página
        getNextPageParam: (lastPage, allPages) => {
            // Spring Boot manda "last: true" cuando ya no hay más datos
            if (lastPage.last) {
                return undefined; // Ya no hay más páginas
            }
            // Si hay más, la siguiente página es el número total de páginas que ya cargamos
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
   useEffect(() => {
    const stompClient = new Client({
        webSocketFactory: () => new SockJS(`${baseUrl}/ws-restaurante`),

        onConnect: () => {
            console.log('🔌 Conectado al canal de Pedidos (Modo Infinite Scroll)');

            stompClient.subscribe('/topic/pedidos', (mensaje) => {
                const pedidoActualizado: Pedido = JSON.parse(mensaje.body);

                // 1. Obtenemos la caché (que ahora es de tipo InfiniteData)
                const cacheInfinita = queryClient.getQueryData<any>(['pedidos']);

                // 2. Buscamos el pedido anterior aplanando todas las páginas que el usuario cargó
                const todosLosPedidosCargados = cacheInfinita?.pages.flatMap((page: any) => page.content) || [];
                const pedidoAnterior = todosLosPedidosCargados.find((p: Pedido) => p.id === pedidoActualizado.id);

                // --- LÓGICA DE NOTIFICACIONES ---
                const sonido = new Audio('./media/notification.mp3');
                sonido.play().catch(e => console.log("El navegador bloqueó el audio inicial"));

                if (!pedidoAnterior) {
                    toast.success(`¡Nuevo pedido #${pedidoActualizado.id} recibido!`, { icon: '🔔' });
                } else if (pedidoAnterior.estado !== pedidoActualizado.estado) {
                    const estadoLegible = pedidoActualizado.estado.replace('_', ' ');
                    toast(`Pedido #${pedidoActualizado.id}: ${estadoLegible}`, {
                        icon: '🔄',
                        style: { borderRadius: '10px', background: '#333', color: '#fff' }
                    });
                }

                // --- ACTUALIZACIÓN DE LA CACHÉ INFINITA ---
                queryClient.setQueryData(['pedidos'], (oldData: any) => {
                    if (!oldData) return oldData;

                    const pedidoExisteEnCache = oldData.pages.some((page: any) => 
                        page.content.some((p: Pedido) => p.id === pedidoActualizado.id)
                    );

                    if (pedidoExisteEnCache) {
                        // CASO A: El pedido ya está en alguna de las páginas cargadas -> LO ACTUALIZAMOS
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
                        // CASO B: Es un pedido nuevo -> LO AGREGAMOS AL PRINCIPIO DE LA PRIMERA PÁGINA
                        // Esto asegura que el cocinero vea lo más nuevo arriba de todo al instante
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
        },
        onStompError: (frame) => console.error('❌ Error de STOMP:', frame),
    });

    stompClient.activate();

    return () => {
        if (stompClient.active) stompClient.deactivate();
    };
}, [queryClient]);

    return (
        <div className="p-4 md:p-6 flex flex-col h-full">
            <h1 className='text-2xl font-bold mb-6 text-slate-800'>
                {user?.rolPrincipal === "ROLE_CLIENTE" ? 'Mis Pedidos' : 'Panel de Comandas'}
            </h1>
            
            {isLoading && <p>Cargando primeros pedidos...</p>}

            {data && (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {/* ATENCIÓN AQUÍ: Con InfiniteQuery, 'data.pages' es un arreglo de arreglos.
                      Tenemos que mapear las páginas, y luego mapear el 'content' de Spring Boot.
                    */}
                    {data.pages.map((page, i) => (
                        <div key={i} className="contents"> {/* contents evita que el div rompa la grilla */}
                            {page.content.map((pedido: Pedido) => (
                                user?.rolPrincipal === "ROLE_CLIENTE" ? 
                                    <PedidoClienteCard key={pedido.id} pedido={pedido} /> :
                                    <PedidoCard key={pedido.id} pedido={pedido} />
                            ))}
                        </div>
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