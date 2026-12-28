import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { api } from './axiosConfig';
import type { Pedido, PedidoSeguimientoMesa } from '../interfaces/pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import type { RecursosResponse } from '../interfaces/ingrediente.interface';
import type { MetricasRestaurante } from '../interfaces/metricas.interface';
import type { DetalleEditarPayload } from '../interfaces/detallePedido.interface';
import type { CartaPublicaResponse } from '../interfaces/carta.interface';
import type { MiRestauranteResponse, PersonalizacionRestaurante } from '../interfaces/restaurante.interface';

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

export const consultaCartaPublica = (
    restauranteId: string | undefined,
    endpoint = `/api/public/restaurantes/${restauranteId}/carta`
) =>
    queryOptions({
        queryKey: ['carta-publica', restauranteId],
        enabled: !!restauranteId,
        queryFn: async () => {
            const response = await api.get<CartaPublicaResponse>(endpoint);
            return response.data;
        },
    });

export const consultaMiRestaurante = (restauranteId?: number | null, enabled = true) =>
    queryOptions({
        queryKey: ['mi-restaurante', restauranteId],
        enabled: enabled && !!restauranteId,
        queryFn: async () => {
            const response = await api.get<MiRestauranteResponse>('/api/rest/mi-restaurante');
            return response.data;
        },
    });

export interface EstadoMercadoPago {
    conectado: boolean;
    userId: string | null;
    error?: string | null;
}

export const consultaEstadoMercadoPago = (restauranteId?: number | null, enabled = true) =>
    queryOptions({
        queryKey: ['mercadopago-estado', restauranteId],
        enabled: enabled && !!restauranteId,
        queryFn: async () => {
            const response = await api.get<EstadoMercadoPago>('/api/rest/admin/mercadopago/estado');
            return response.data;
        },
    });

export const conectarMercadoPagoRequest = async (): Promise<string> => {
    const response = await api.get<{ url: string }>('/api/rest/admin/mercadopago/conectar');
    return response.data.url;
};

export const desconectarMercadoPagoRequest = async (): Promise<void> => {
    await api.delete('/api/rest/admin/mercadopago/desconectar');
};

export const pagarPedidoRequest = async (pedidoId: number): Promise<string> => {
    const response = await api.post<{ initPoint: string }>(`/api/rest/pedidos/${pedidoId}/pagar`);
    return response.data.initPoint;
};

export const pagarMesaRequest = async (
    restauranteId: string | undefined,
    numeroMesa: number
): Promise<string> => {
    const response = await api.post<{ initPoint: string }>(
        `/api/public/restaurantes/${restauranteId}/mesas/${numeroMesa}/pagar`
    );
    return response.data.initPoint;
};

export const actualizarPersonalizacionRequest = async (personalizacion: PersonalizacionRestaurante) => {
    const response = await api.put<MiRestauranteResponse>(
        '/api/rest/mi-restaurante/personalizacion',
        personalizacion
    );
    return response.data;
};

export const actualizarModoPagoRequest = async (pagoAlPedir: boolean): Promise<MiRestauranteResponse> => {
    const response = await api.patch<MiRestauranteResponse>(
        '/api/rest/mi-restaurante/pago',
        { pagoAlPedir }
    );
    return response.data;
};

export const subirImagenRequest = async (archivo: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', archivo);
    const response = await api.post<{ url: string }>('/api/rest/imagenes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.url;
};

export const consultaPedidosMesa = (
    restauranteId: string | undefined,
    sesionMesaId: string,
    endpoint = `/api/public/restaurantes/${restauranteId}/mesas/${encodeURIComponent(sesionMesaId)}/pedidos`
) =>
    queryOptions({
        queryKey: ['pedidos-mesa', restauranteId, sesionMesaId],
        enabled: !!restauranteId && !!sesionMesaId,
        queryFn: async () => {
            const response = await api.get<Pedido[]>(endpoint);
            return response.data;
        },
    });

export const consultaPedidosActivosPorMesa = (
    restauranteId: string | undefined,
    numeroMesa: number,
    endpoint = `/api/public/restaurantes/${restauranteId}/mesas/${numeroMesa}/pedidos-activos`
) =>
    queryOptions({
        queryKey: ['pedidos-activos-mesa', restauranteId, numeroMesa],
        enabled: !!restauranteId && Number.isInteger(numeroMesa) && numeroMesa > 0,
        queryFn: async () => {
            const response = await api.get<PedidoSeguimientoMesa[]>(endpoint);
            return response.data;
        },
    });

export const confirmarPedidoPublicoRequest = async (
    restauranteId: string | undefined,
    payload: {
        numeroMesa: number;
        sesionMesaId: string;
        items: Array<{
            productoId: number;
            cantidad: number;
            observaciones: string | null;
        }>;
    },
    endpoint = `/api/public/restaurantes/${restauranteId}/pedidos`
) => {
    const response = await api.post<Pedido>(endpoint, payload);
    return response.data;
};

export const solicitarCuentaMesaRequest = async (
    restauranteId: string | undefined,
    numeroMesa: number,
    endpoint = `/api/public/restaurantes/${restauranteId}/mesas/numero/${numeroMesa}/pedir-cuenta`
) => {
    const response = await api.post<Pedido[]>(endpoint);
    return response.data;
};

export const cerrarMesaRequest = async (numeroMesa: number) => {
    const response = await api.post<Pedido[]>(`/api/rest/mesas/${numeroMesa}/cerrar`);
    return response.data;
};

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

export const consultaIngredientes = (
    restauranteId?: number | null,
    enabled = true,
    tipo?: string,
    busqueda = ''
) =>
    queryOptions({
        queryKey: ['ingredientes', restauranteId, tipo, busqueda],
        enabled: enabled && !!restauranteId,
        queryFn: async () => {
            const response = await api.get<RecursosResponse>('/api/rest/recursos', {
                params: { tipo, busqueda },
            });
            return response.data;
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