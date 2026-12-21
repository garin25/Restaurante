import { useEffect } from 'react';
import { Client } from '@stomp/stompjs';
import { useQueryClient } from '@tanstack/react-query';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';
import type { Pedido } from '../interfaces/pedido.interface';

const ESTADOS_COMENSAL: Record<string, { label: string }> = {
    PENDIENTE: { label: 'Recibido' },
    EN_COCINA: { label: 'En cocina' },
    LISTO: { label: 'Listo para entregar' },
    ENTREGADO: { label: 'Entregado' },
};

export const usePedidosRealtime = (
    restauranteId: string | undefined,
    sesionMesaId: string
) => {
    const queryClient = useQueryClient();
    const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

    useEffect(() => {
        if (!restauranteId || !sesionMesaId) return;

        const queryKey = ['pedidos-mesa', restauranteId, sesionMesaId];
        const stompClient = new Client({
            webSocketFactory: () => new SockJS(`${baseUrl}/ws-restaurante`),
            onConnect: () => {
                stompClient.subscribe(`/topic/restaurante/${restauranteId}/pedidos`, (mensaje) => {
                    const pedidoActualizado: Pedido = JSON.parse(mensaje.body);
                    if (pedidoActualizado.sesionMesaId !== sesionMesaId) return;

                    const pedidoAnterior = queryClient.getQueryData<Pedido[]>(queryKey)
                        ?.find((pedido) => pedido.id === pedidoActualizado.id);
                    queryClient.setQueryData<Pedido[]>(queryKey, (prev = []) => {
                        const existe = prev.some((pedido) => pedido.id === pedidoActualizado.id);
                        return existe
                            ? prev.map((pedido) =>
                                pedido.id === pedidoActualizado.id ? pedidoActualizado : pedido
                            )
                            : [pedidoActualizado, ...prev];
                    });

                    if (
                        pedidoAnterior
                        && pedidoAnterior.minutosDemoraEstimada
                            !== pedidoActualizado.minutosDemoraEstimada
                    ) {
                        toast(
                            `Pedido #${pedidoActualizado.id}: demora estimada ~${pedidoActualizado.minutosDemoraEstimada ?? 15} min`,
                            { icon: '⏱' }
                        );
                    } else {
                        const estado = ESTADOS_COMENSAL[pedidoActualizado.estado];
                        toast(
                            `Pedido #${pedidoActualizado.id}: ${estado?.label ?? pedidoActualizado.estado}`,
                            { icon: '🔔' }
                        );
                    }
                });
            },
        });

        stompClient.activate();
        return () => {
            if (stompClient.active) void stompClient.deactivate();
        };
    }, [restauranteId, sesionMesaId, baseUrl, queryClient]);
};
