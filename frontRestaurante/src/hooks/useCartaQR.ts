import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
    consultaCartaPublica,
    consultaPedidosActivosPorMesa,
    consultaPedidosMesa,
    confirmarPedidoPublicoRequest,
    solicitarCuentaMesaRequest,
} from '../api/consultas';
import type { ItemCarrito } from '../interfaces/carta.interface';
import type { Pedido } from '../interfaces/pedido.interface';
import { extraerMensajeError } from '../utils/errorMessage';
import { usePedidosRealtime } from './usePedidosRealtime';

interface UseCartaQROptions {
    restauranteId: string | undefined;
    numeroMesa: number;
    sesionMesaId: string;
    carrito: ItemCarrito[];
    limpiarCarrito: () => void;
    cerrarCarrito: () => void;
}

export const useCartaPublica = (restauranteId: string | undefined) => {
    const cartaQuery = useQuery(consultaCartaPublica(restauranteId));

    return {
        carta: cartaQuery.data,
        isLoading: cartaQuery.isLoading,
        isError: cartaQuery.isError,
    };
};

export const useSeguimientoPedidosPorMesa = (
    restauranteId: string | undefined,
    numeroMesa: number,
    sesionMesaId?: string
) => {
    const pedidosQuery = useQuery(consultaPedidosActivosPorMesa(restauranteId, numeroMesa));
    usePedidosRealtime(restauranteId, sesionMesaId ?? '', numeroMesa);

    return {
        pedidosActivosMesa: pedidosQuery.data ?? [],
        isLoading: pedidosQuery.isLoading,
        isError: pedidosQuery.isError,
    };
};

export const useCartaQR = ({
    restauranteId,
    numeroMesa,
    sesionMesaId,
    carrito,
    limpiarCarrito,
    cerrarCarrito,
}: UseCartaQROptions) => {
    const queryClient = useQueryClient();
    const pedidosQueryKey = ['pedidos-mesa', restauranteId, sesionMesaId];

    const cartaPublica = useCartaPublica(restauranteId);
    const seguimientoMesa = useSeguimientoPedidosPorMesa(
        restauranteId,
        numeroMesa,
        sesionMesaId
    );
    const pedidosQuery = useQuery(consultaPedidosMesa(restauranteId, sesionMesaId));

    const confirmarPedidoMutation = useMutation({
        mutationFn: async () => {
            const payload = {
                numeroMesa,
                sesionMesaId,
                items: carrito.map((item) => ({
                    productoId: item.producto.id,
                    cantidad: item.cantidad,
                    observaciones: item.observaciones.trim() || null,
                })),
            };
            return confirmarPedidoPublicoRequest(restauranteId, payload);
        },
        onSuccess: (nuevoPedido) => {
            limpiarCarrito();
            cerrarCarrito();
            queryClient.setQueryData<Pedido[]>(pedidosQueryKey, (prev = []) =>
                prev.some((pedido) => pedido.id === nuevoPedido.id)
                    ? prev
                    : [nuevoPedido, ...prev]
            );
            queryClient.invalidateQueries({
                queryKey: ['pedidos-activos-mesa', restauranteId, numeroMesa],
            });
            toast.success(`¡Pedido #${nuevoPedido.id} enviado a la cocina!`);
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo enviar el pedido'));
        },
    });

    const solicitarCuentaMutation = useMutation({
        mutationFn: async () => {
            return solicitarCuentaMesaRequest(restauranteId, sesionMesaId);
        },
        onSuccess: (pedidosActualizados) => {
            queryClient.setQueryData<Pedido[]>(pedidosQueryKey, pedidosActualizados);
            toast.success('El camarero ya fue avisado. Gracias.');
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo avisar al camarero'));
        },
    });

    const pedidosMesa = pedidosQuery.data ?? [];
    const pedidosActivosMesa = seguimientoMesa.pedidosActivosMesa;
    const pedidosCuenta = pedidosMesa.filter(
        (pedido) => pedido.estado !== 'CANCELADO' && pedido.estado !== 'CERRADO'
    );
    const itemsCuenta = pedidosCuenta.flatMap((pedido) =>
        pedido.detalles.map((detalle) => ({
            ...detalle,
            pedidoId: pedido.id,
            subtotal: Number.isFinite(detalle.subtotal)
                ? detalle.subtotal
                : detalle.producto.precio * detalle.cantidad,
        }))
    );
    const totalCuenta = itemsCuenta.reduce((total, item) => total + item.subtotal, 0);

    return {
        ...cartaPublica,
        pedidosActivosMesa,
        itemsCuenta,
        totalCuenta,
        cuentaSolicitada: pedidosMesa.some((pedido) => pedido.cuentaSolicitada === true),
        hayPedidoListo: pedidosActivosMesa.some(
            (pedido) => pedido.estado === 'LISTO' || pedido.estado === 'ENTREGADO'
        ),
        confirmarPedidoMutation,
        solicitarCuentaMutation,
    };
};
