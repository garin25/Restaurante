import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from "react";
import { api } from '../api/axiosConfig';
import { useSearchParams } from 'react-router-dom';
import type { SendPedido } from '../interfaces/send.pedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import { CarruselNativo } from '../components/CarruselNativo';
import { useAuth } from '../context/AuthContext';

const Platos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [haciendoPedido, setHaciendoPedido] = useState(false);
    const [idPlatosSeleccionados, setIdPlatosSeleccionados] = useState<SendPedido[]>([]);
    const [searchParams] = useSearchParams();

    const slug = searchParams.get('slug');
    const tenantKey = user?.restauranteId ?? slug;

   const { data, isLoading } = useQuery({
        queryKey: ['platos', tenantKey],
        enabled: !!tenantKey,
        queryFn: async () => {
            // Si hay usuario logueado usa su token; si entró por QR público usa el slug
            const endpoint = user?.restauranteId
                ? '/api/rest/platos'
                : `/api/rest/public/menu/${slug}`;
            const response = await api.get(endpoint);
            return response.data;
        }
    });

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
        },
        onError: (error) => {
            console.error("Error al confirmar:", error);
        }
    });

    const hacerPedido = () => {
        setHaciendoPedido(true);
    }
    const cancelarPedido = () => {
        setHaciendoPedido(false);
    }

    const agregarProducto = (producto: SendPedido) => {
        console.log("Producto a agregar:", producto);
        setIdPlatosSeleccionados(prev => [...prev, producto]);
    }
    const pedidoIdAEditar = searchParams.get('pedidoId');

    const [agregandoAlPedido, setAgregandoAlPedido] = useState(!!pedidoIdAEditar); // Si hay un pedidoId en la URL, estamos agregando al pedido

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

    const platos = data?.filter((plato: Producto) => plato.tipoPlato !== "BEBIDA");
    const bebidas = data?.filter((plato: Producto) => plato.tipoPlato === "BEBIDA");
    return (
        <div className="w-full overflow-hidden box-border">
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
            {isLoading && <p>Cargando platos...</p>}

            <div className='flex items-center m-6'>
                <h2 className="text-2xl font-bold text-slate-800 px-4">Nuestros Platos</h2>
                {!haciendoPedido && <button onClick={hacerPedido} className="bg-slate-500 text-white text-sm font-bold flex border rounded-2xl p-1 gap-1 hover:bg-slate-950">Hacer Pedido</button>}
                {haciendoPedido && <button onClick={cancelarPedido} className="bg-red-300 text-white text-sm font-bold flex border rounded-2xl p-1 gap-1 hover:bg-red-500">Cancelar Pedido</button>}
                {haciendoPedido && <button onClick={() => mutationConfirmarPedido.mutate()} className="bg-green-300 text-white text-sm font-bold flex border rounded-2xl p-1 gap-1 hover:bg-green-500">Confirmar Pedido</button>}
            </div>

            <CarruselNativo
                titulo=""
                productos={platos}
                haciendoPedido={haciendoPedido}
                agregandoAlPedido={agregandoAlPedido}
                agregarProducto={agregarProducto}
            />

            <CarruselNativo
                titulo="Bebidas Refrescantes"
                productos={bebidas}
                haciendoPedido={haciendoPedido}
                agregandoAlPedido={agregandoAlPedido}
                agregarProducto={agregarProducto}
            />
        </div>
    )
}

export default Platos