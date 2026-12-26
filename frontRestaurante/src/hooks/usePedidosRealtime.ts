import { useEffect } from 'react';
import { Client } from '@stomp/stompjs';
import { useQueryClient } from '@tanstack/react-query';
import SockJS from 'sockjs-client';
import toast from 'react-hot-toast';
import type { Pedido, PedidoSeguimientoMesa } from '../interfaces/pedido.interface';

const ESTADOS_COMENSAL: Record<string, { label: string }> = {
    PENDIENTE: { label: 'Recibido' },
    EN_COCINA: { label: 'En cocina' },
    LISTO: { label: 'Listo para entregar' },
    ENTREGADO: { label: 'Entregado' },
};

export const usePedidosRealtime = (
    restauranteId: string | undefined,
    sesionMesaId: string,
    numeroMesa?: number
) => {
    const queryClient = useQueryClient();
    const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

    useEffect(() => {
        const seguimientoPorMesa = numeroMesa !== undefined;
        if (!restauranteId || (!seguimientoPorMesa && !sesionMesaId)) return;

        const queryKey = seguimientoPorMesa
            ? ['pedidos-activos-mesa', restauranteId, numeroMesa]
            : ['pedidos-mesa', restauranteId, sesionMesaId];
        const queryKeySesion = ['pedidos-mesa', restauranteId, sesionMesaId];
        const stompClient = new Client({
            webSocketFactory: () => new SockJS(`${baseUrl}/ws-restaurante`),
            onConnect: () => {
                stompClient.subscribe(`/topic/restaurante/${restauranteId}/pedidos`, (mensaje) => {
                    const pedidoActualizado: Pedido = JSON.parse(mensaje.body);
                    if (seguimientoPorMesa
                        ? pedidoActualizado.numeroMesa !== numeroMesa
                        : pedidoActualizado.sesionMesaId !== sesionMesaId) return;

                    const pedidoAnterior = seguimientoPorMesa
                        ? queryClient.getQueryData<PedidoSeguimientoMesa[]>(queryKey)
                            ?.find((pedido) => pedido.id === pedidoActualizado.id)
                        : queryClient.getQueryData<Pedido[]>(queryKey)
                            ?.find((pedido) => pedido.id === pedidoActualizado.id);
                    if (seguimientoPorMesa) {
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
                        queryClient.setQueryData<PedidoSeguimientoMesa[]>(queryKey, (prev = []) => {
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
                        if (
                            sesionMesaId
                            && pedidoActualizado.sesionMesaId === sesionMesaId
                        ) {
                            queryClient.setQueryData<Pedido[]>(queryKeySesion, (prev = []) => {
                                const existe = prev.some((pedido) => pedido.id === pedidoActualizado.id);
                                return existe
                                    ? prev.map((pedido) =>
                                        pedido.id === pedidoActualizado.id ? pedidoActualizado : pedido
                                    )
                                    : [pedidoActualizado, ...prev];
                            });
                        }
                    } else {
                        queryClient.setQueryData<Pedido[]>(queryKey, (prev = []) => {
                            const existe = prev.some((pedido) => pedido.id === pedidoActualizado.id);
                            return existe
                                ? prev.map((pedido) =>
                                    pedido.id === pedidoActualizado.id ? pedidoActualizado : pedido
                                )
                                : [pedidoActualizado, ...prev];
                        });
                    }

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
    }, [restauranteId, sesionMesaId, numeroMesa, baseUrl, queryClient]);
};
