import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { api } from './axiosConfig';
import type { Pedido } from '../interfaces/pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import type { RecursosResponse } from '../interfaces/ingrediente.interface';
import type { MetricasRestaurante } from '../interfaces/metricas.interface';
import type { DetalleEditarPayload } from '../interfaces/detallePedido.interface';

interface PaginaPedidos {
    content: Pedido[];
    last: boolean;
}

export const consultaPlatos = (
    tenantKey: string | number | null,
    endpoint = '/api/rest/platos'
) =>
    queryOptions({
        queryKey: ['platos', tenantKey],
        enabled: !!tenantKey,
        queryFn: async () => {
            const response = await api.get<Producto[]>(endpoint);
            return response.data;
        },
    });

export const consultaPedidos = (restauranteId?: number | null) =>
    infiniteQueryOptions({
        queryKey: ['pedidos', restauranteId],
        enabled: !!restauranteId,
        queryFn: async ({ pageParam }) => {
            const response = await api.get<PaginaPedidos>(
                `/api/rest/pedidos?page=${pageParam}&size=10`
            );
            return response.data;
        },
        getNextPageParam: (lastPage, allPages) =>
            lastPage.last ? undefined : allPages.length,
        initialPageParam: 0,
    });

    export const consultaMetricasAdmin = (restauranteId?: number | null, enabled = true) =>
    queryOptions({
        queryKey: ['metricas-admin', restauranteId],
        enabled: enabled && !!restauranteId,
        queryFn: async () => {
            const response = await api.get<MetricasRestaurante>('/api/rest/admin/metricas');
            return response.data;
        },
    });

export const consultaIngredientes = (restauranteId?: number | null, enabled = true) =>
    queryOptions({
        queryKey: ['ingredientes', restauranteId],
        enabled: enabled && !!restauranteId,
        queryFn: async () => {
            const response = await api.get<RecursosResponse>('/api/rest/recursos');
            return response.data.ingredientes;
        },
    });

export const consultaPedidoPorId = (restauranteId?: number | null, pedidoId?: string) =>
    queryOptions({
        queryKey: ['pedido', restauranteId, pedidoId],
        enabled: !!restauranteId && !!pedidoId,
        queryFn: async () => {
            const response = await api.get<Pedido>(`/api/rest/pedido/${pedidoId}`);
            return response.data;
        },
    });

    export const editarPedidoRequest = async (
    pedidoId: string,
    detalles: DetalleEditarPayload[]
) => {
    const response = await api.put(`/api/camarero/editar/pedido/${pedidoId}`, {
        detalles,
    });
    return response.data;
};