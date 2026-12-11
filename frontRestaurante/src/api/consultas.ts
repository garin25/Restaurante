import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { api } from './axiosConfig';
import type { Pedido } from '../interfaces/pedido.interface';
import type { Producto } from '../interfaces/producto.interface';

interface PaginaPedidos {
    content: Pedido[];
    last: boolean;
}

export const consultaPlatos = (tenantKey: string | number | null, endpoint: string) =>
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
