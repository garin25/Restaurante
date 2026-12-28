import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
    consultaCartaPublica,
    consultaPedidosActivosPorMesa,
    confirmarPedidoPublicoRequest,
    pagarMesaRequest,
    pagarPedidoRequest,
    solicitarCuentaMesaRequest,
} from '../api/consultas';
import type { ItemCarrito } from '../interfaces/carta.interface';
import type { ItemCuentaMesa, PedidoSeguimientoMesa } from '../interfaces/pedido.interface';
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

    const pedidosActivosMesa = pedidosQuery.data ?? [];
    const itemsCuenta: ItemCuentaMesa[] = pedidosActivosMesa.flatMap((pedido) =>
        pedido.detalles.map((detalle) => {
            const cantidad = Number(detalle.cantidad);
            const subtotalDetalle = obtenerSubtotalDetalle(detalle, cantidad);
            const subtotal = subtotalDetalle
                ?? (pedido.detalles.length === 1 ? numeroFinito(pedido.precioFinal) : null);
            const precioUnitario = numeroFinito(detalle.precioUnitario)
                ?? (subtotal !== null && cantidad > 0 ? subtotal / cantidad : null);

            return {
                id: detalle.id,
                pedidoId: pedido.id,
                cantidad,
                nombreProducto: detalle.nombreProducto,
                precioUnitario,
                subtotal,
            };
        })
    );
    const totalCuenta = pedidosActivosMesa.reduce((total, pedido) => {
        const subtotales = pedido.detalles.map((detalle) =>
            obtenerSubtotalDetalle(detalle, Number(detalle.cantidad))
        );
        const tieneTodosLosSubtotales = subtotales.length > 0
            && subtotales.every((subtotal): subtotal is number => subtotal !== null);
        const subtotalPedido = tieneTodosLosSubtotales
            ? subtotales.reduce((subtotal, actual) => subtotal + actual, 0)
            : numeroFinito(pedido.precioFinal)
                ?? subtotales.reduce<number>((subtotal, actual) => subtotal + (actual ?? 0), 0);
        return total + subtotalPedido;
    }, 0);

    return {
        pedidosActivosMesa,
        itemsCuenta,
        totalCuenta,
        cuentaSolicitada: pedidosActivosMesa.some((pedido) => pedido.cuentaSolicitada === true),
        hayPedidoListo: pedidosActivosMesa.some(
            (pedido) => pedido.estado === 'LISTO' || pedido.estado === 'ENTREGADO'
        ),
        isLoading: pedidosQuery.isLoading,
        isError: pedidosQuery.isError,
    };
};

const numeroFinito = (valor: number | null | undefined): number | null =>
    typeof valor === 'number' && Number.isFinite(valor) ? valor : null;

const obtenerSubtotalDetalle = (
    detalle: PedidoSeguimientoMesa['detalles'][number],
    cantidad: number
): number | null => {
    const subtotal = numeroFinito(detalle.subtotal);
    if (subtotal !== null) return subtotal;

    const precioUnitario = numeroFinito(detalle.precioUnitario);
    return precioUnitario !== null ? precioUnitario * cantidad : null;
};

export const useSolicitarCuentaMesa = (
    restauranteId: string | undefined,
    numeroMesa: number
) => {
    const queryClient = useQueryClient();
    const pedidosActivosQueryKey = ['pedidos-activos-mesa', restauranteId, numeroMesa];

    return useMutation({
        mutationFn: async () => solicitarCuentaMesaRequest(restauranteId, numeroMesa),
        onSuccess: () => {
            queryClient.setQueryData<PedidoSeguimientoMesa[]>(
                pedidosActivosQueryKey,
                (pedidos = []) => pedidos.map((pedido) => ({ ...pedido, cuentaSolicitada: true }))
            );
            queryClient.invalidateQueries({
                queryKey: pedidosActivosQueryKey,
            });
            toast.success('El camarero ya fue avisado. Gracias.');
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo avisar al camarero'));
        },
    });
};

export const usePagarPedido = () => useMutation({
    mutationFn: pagarPedidoRequest,
    onSuccess: (initPoint) => {
        window.location.href = initPoint;
    },
    onError: (err: unknown) => {
        toast.error(extraerMensajeError(
            err,
            'Para generar el QR el admin debe conectar su Mercado Pago'
        ));
    },
});

export const usePagarMesa = (
    restauranteId: string | undefined,
    numeroMesa: number
) => useMutation({
    mutationFn: () => pagarMesaRequest(restauranteId, numeroMesa),
    onSuccess: (initPoint) => {
        window.location.href = initPoint;
    },
    onError: (err: unknown) => {
        toast.error(extraerMensajeError(
            err,
            'Para generar el QR el admin debe conectar su Mercado Pago'
        ));
    },
});

export const useCartaQR = ({
    restauranteId,
    numeroMesa,
    sesionMesaId,
    carrito,
    limpiarCarrito,
    cerrarCarrito,
}: UseCartaQROptions) => {
    const queryClient = useQueryClient();

    const cartaPublica = useCartaPublica(restauranteId);
    const seguimientoMesa = useSeguimientoPedidosPorMesa(
        restauranteId,
        numeroMesa,
        sesionMesaId
    );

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
        onSuccess: async (nuevoPedido) => {
            limpiarCarrito();
            cerrarCarrito();
            queryClient.invalidateQueries({
                queryKey: ['pedidos-activos-mesa', restauranteId, numeroMesa],
            });
            if (cartaPublica.carta?.pagoAlPedir) {
                try {
                    window.location.href = await pagarPedidoRequest(nuevoPedido.id);
                } catch (err: unknown) {
                    toast.error(extraerMensajeError(err, 'No se pudo iniciar el pago con Mercado Pago'));
                }
                return;
            }
            toast.success(`¡Pedido #${nuevoPedido.id} enviado a la cocina!`);
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo enviar el pedido'));
        },
    });

    const solicitarCuentaMutation = useSolicitarCuentaMesa(restauranteId, numeroMesa);

    const pedidosActivosMesa = seguimientoMesa.pedidosActivosMesa;

    return {
        ...cartaPublica,
        pedidosActivosMesa,
        itemsCuenta: seguimientoMesa.itemsCuenta,
        totalCuenta: seguimientoMesa.totalCuenta,
        cuentaSolicitada: seguimientoMesa.cuentaSolicitada,
        hayPedidoListo: seguimientoMesa.hayPedidoListo,
        confirmarPedidoMutation,
        solicitarCuentaMutation,
    };
};
