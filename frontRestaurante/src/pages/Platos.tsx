import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from "react";
import { api } from '../api/axiosConfig';
import { useSearchParams } from 'react-router-dom';
import type { SendPedido } from '../interfaces/send.pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import { CarruselNativo } from '../components/CarruselNativo';
import FormPlato from '../components/FormPlato';
import { EVENTO_EDITAR_PRODUCTO, EVENTO_ELIMINAR_PRODUCTO } from '../components/PlatoCard';
import { useAuth } from '../context/AuthContext';
import { agruparProductosPorCategoria } from '../utils/productosPorCategoria';
import { extraerMensajeError } from '../utils/errorMessage';
import { consultaPlatos } from '../api/consultas';
import PlatoCardSkeleton from '../components/PlatoCardSkeleton';
import toast from 'react-hot-toast';

const Platos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [haciendoPedido, setHaciendoPedido] = useState(false);
    const [idPlatosSeleccionados, setIdPlatosSeleccionados] = useState<SendPedido[]>([]);
    const [productoAEditar, setProductoAEditar] = useState<Producto | null>(null);
    const [searchParams] = useSearchParams();

    const slug = searchParams.get('slug');
    const tenantKey = user?.restauranteId ?? slug;

    // Si hay usuario logueado usa su token; si entró por QR público usa el slug
    const endpoint = user?.restauranteId
        ? '/api/rest/platos'
        : `/api/rest/public/menu/${slug}`;
    const { data, isLoading } = useQuery(consultaPlatos(tenantKey ?? null, endpoint));

    const eliminarProductoMutation = useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/api/rest/productos/${id}`);
        },
        onSuccess: (_, idEliminado) => {
            if (productoAEditar?.id === idEliminado) {
                setProductoAEditar(null);
            }
            queryClient.invalidateQueries({ queryKey: ['platos', tenantKey] });
            toast.success('Producto eliminado');
        },
        onError: (error: unknown) => {
            console.error('Error al eliminar producto:', error);
            toast.error(extraerMensajeError(error, 'No se pudo eliminar el producto'));
        },
    });
    const eliminarProducto = eliminarProductoMutation.mutate;

    useEffect(() => {
        const handleEditar = (event: Event) => {
            const producto = (event as CustomEvent<Producto>).detail;
            setProductoAEditar(producto);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        const handleEliminar = (event: Event) => {
            const id = (event as CustomEvent<number>).detail;
            if (window.confirm('¿Estás seguro de que querés eliminar este producto?')) {
                eliminarProducto(id);
            }
        };

        window.addEventListener(EVENTO_EDITAR_PRODUCTO, handleEditar);
        window.addEventListener(EVENTO_ELIMINAR_PRODUCTO, handleEliminar);
        return () => {
            window.removeEventListener(EVENTO_EDITAR_PRODUCTO, handleEditar);
            window.removeEventListener(EVENTO_ELIMINAR_PRODUCTO, handleEliminar);
        };
    }, [eliminarProducto]);

    const confirmarPedido = async () => {
        setHaciendoPedido(false);
        const response = await api.post('/api/rest/pedido', { productoCantidad: idPlatosSeleccionados });
        return response.data;
    };

    const mutationConfirmarPedido = useMutation({
        mutationFn: confirmarPedido,
        onSuccess: () => {
            setIdPlatosSeleccionados([]);
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            queryClient.invalidateQueries({ queryKey: ['platos', tenantKey] });
            toast.success('¡Pedido enviado con éxito!');
        },
        onError: (error: unknown) => {
            console.error("Error al confirmar:", error);
            toast.error(extraerMensajeError(error, 'No se pudo confirmar el pedido'));
        }
    });

    const hacerPedido = () => {
        setHaciendoPedido(true);
    };
    const cancelarPedido = () => {
        setHaciendoPedido(false);
    };

    const agregarProducto = (producto: SendPedido) => {
        setIdPlatosSeleccionados(prev => [...prev, producto]);
    };
    const pedidoIdAEditar = searchParams.get('pedidoId');

    const [agregandoAlPedido, setAgregandoAlPedido] = useState(!!pedidoIdAEditar);

    const getplatoNombre = (idProducto: number) => {
        return data?.find((plato: Producto) => plato.id === idProducto)?.nombre;
    };

    const removerDelPedido = (idProducto: number) => {
        setIdPlatosSeleccionados(prev =>
            prev.filter(item => item.idProducto !== idProducto)
        );
        if (idPlatosSeleccionados.length === 0) {
            setHaciendoPedido(false);
            setAgregandoAlPedido(false);
        }
    };

    const gruposPorCategoria = agruparProductosPorCategoria(data);

    return (
        <div className="w-full overflow-hidden box-border">
            {productoAEditar && (
                <FormPlato
                    productoAEditar={productoAEditar}
                    onCancelEdit={() => setProductoAEditar(null)}
                />
            )}
            {idPlatosSeleccionados.length > 0 && (
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h2 className="text-lg font-bold mb-3">Platos en el pedido:</h2>
                    <ul className="space-y-2">
                        {idPlatosSeleccionados.map((item) => (
                            <li key={`${item.idProducto}-${item.cantidad}`} className="flex justify-between items-center bg-white p-2 rounded">
                                <span>{getplatoNombre(item.idProducto)} x{item.cantidad}</span>
                                <button
                                    onClick={() => removerDelPedido(item.idProducto)}
                                    className="text-red-500 hover:text-red-700 text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <div className='flex items-center m-6 gap-2'>
                <h2 className="text-2xl font-bold text-slate-800 px-4">Nuestro Menú</h2>
                {!haciendoPedido && <button onClick={hacerPedido} className="bg-slate-500 text-white text-sm font-bold flex border rounded-2xl p-1 px-3 gap-1 hover:bg-slate-950">Hacer Pedido</button>}
                {haciendoPedido && <button onClick={cancelarPedido} className="bg-red-400 text-white text-sm font-bold flex border rounded-2xl p-1 px-3 gap-1 hover:bg-red-500">Cancelar Pedido</button>}
                {haciendoPedido && <button onClick={() => mutationConfirmarPedido.mutate()} className="bg-green-500 text-white text-sm font-bold flex border rounded-2xl p-1 px-3 gap-1 hover:bg-green-600">Confirmar Pedido</button>}
            </div>

            {isLoading && (
                <section aria-label="Cargando menú" className="w-full py-6">
                    <div className="h-7 w-40 rounded bg-slate-200 animate-pulse mx-4 mb-6" />
                    <div className="flex overflow-hidden gap-6 px-4 pb-8">
                        {[0, 1, 2].map((item) => <PlatoCardSkeleton key={item} />)}
                    </div>
                </section>
            )}

            {gruposPorCategoria.map((grupo) => (
                <CarruselNativo
                    key={grupo.key}
                    titulo={grupo.titulo}
                    productos={grupo.productos}
                    haciendoPedido={haciendoPedido}
                    agregandoAlPedido={agregandoAlPedido}
                    agregarProducto={agregarProducto}
                />
            ))}
        </div>
    );
};

export default Platos;
