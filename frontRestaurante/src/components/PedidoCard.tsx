import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UtensilsCrossed } from 'lucide-react';
import type { Pedido } from "../interfaces/pedido.interface"
import { api } from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { extraerMensajeError } from '../utils/errorMessage';

interface ProductoThumbnailProps {
    imagenUrl?: string | null;
    nombre: string;
}

const ProductoThumbnail = ({ imagenUrl, nombre }: ProductoThumbnailProps) => {
    const [errorCarga, setErrorCarga] = useState(false);
    const urlValida = imagenUrl?.trim();

    if (!urlValida || errorCarga) {
        return (
            <div
                className="w-14 h-14 shrink-0 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400"
                title={nombre}
                aria-label={nombre}
            >
                <UtensilsCrossed className="w-6 h-6" />
            </div>
        );
    }

    return (
        <img
            className="w-14 h-14 shrink-0 object-cover rounded-xl shadow-sm border border-slate-100"
            src={urlValida}
            alt={nombre}
            loading="lazy"
            onError={() => setErrorCarga(true)}
        />
    );
};

interface Props {
    pedido: Pedido,
}
const PedidoCard = ({ pedido}: Props) => {
    const { user } = useAuth();
     const navigate = useNavigate();
    const queryClient = useQueryClient();
    /*const clase = pedido.estado === "PENDIENTE" ?  "bg-red-100" : pedido.estado === "EN_COCINA" ? "bg-yellow-100" : pedido.estado === "LISTO" ? "bg-green-100" : "bg-gray-100";*/
    
    const cocinarPedido = async ()=>{
        console.log("Cocinando Pedido......")
         const response = await api.post(`/api/cocinero/cocinar/${pedido.id}`);
        return response.data;
    }

     const entregarPedido = async ()=>{
        console.log("Entregando Pedido......");
         const response = await api.post(`/api/camarero/entregar/${pedido.id}`);
        return response.data;
    }

       const mutationCocinarPedido = useMutation({
        mutationFn: cocinarPedido,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al confirmar:", error);
        }
    });

     const mutationEntregarPedido = useMutation({
        mutationFn: entregarPedido,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al confirmar:", error);
        }
    });

    const mutationActualizarDemora = useMutation({
        mutationFn: async (minutosExtra: number) => {
            const response = await api.patch(`/api/rest/pedidos/${pedido.id}/demora`, { minutosExtra });
            return response.data as Pedido;
        },
        onSuccess: (pedidoActualizado) => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
            toast.success(`Demora actualizada: ~${pedidoActualizado.minutosDemoraEstimada} min`);
        },
        onError: (error: unknown) => {
            toast.error(extraerMensajeError(error, 'No se pudo actualizar la demora'));
        },
    });
    
    const handleEditarPedido = (idPedido: number) => {
    navigate(`/pedido/${idPedido}`); 
};
    const estilosPorEstado: Record<string, string> = {
        PENDIENTE: "bg-red-500 text-white",     // ¡ALERTA! Pedido nuevo que nadie está haciendo
        EN_COCINA: "bg-blue-500 text-white",    // EN PROCESO: Todo bajo control
        LISTO: "bg-green-500 text-white",       // ¡A ENTREGAR! Esperando al camarero
        // Agrega más si tienes otros estados (ej: CANCELADO, ENTREGADO)
    };

    // 2. BUSCAMOS EL COLOR (Si el estado no existe en el diccionario, usamos slate-800 por defecto)
    const colorCabecera = estilosPorEstado[pedido.estado] || "bg-slate-800 text-white";

    return (
        <div className={`flex flex-col bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden transition-all hover:shadow-md`}>
            
            {/* 3. APLICAMOS EL COLOR DINÁMICO AQUÍ */}
            <div className={`${colorCabecera} px-5 py-3 flex justify-between items-center transition-colors duration-300`}>
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl font-black tracking-wider">PEDIDO #{pedido.id}</span>
                    {pedido.numeroMesa != null && (
                        <span className="bg-white text-slate-900 border border-white/80 px-2.5 py-1 rounded-full text-xs font-extrabold tracking-wide shadow-sm">
                            Mesa #{pedido.numeroMesa}
                        </span>
                    )}
                </div>
                <span className="bg-white/25 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest shadow-sm">
                    {pedido.estado}
                </span>
            </div>

            {/* LISTA DE PRODUCTOS */}
            <div className="flex flex-col flex-grow p-4 gap-3">
                <p className="text-sm font-semibold text-slate-600">
                    ⏱ ~{pedido.minutosDemoraEstimada ?? 15} min
                </p>
                {pedido.detalles.map((detalle) => (
                    <div key={detalle.id} className="flex items-center gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <ProductoThumbnail
                            key={detalle.producto?.imagenUrl ?? 'sin-imagen'}
                            imagenUrl={detalle.producto?.imagenUrl}
                            nombre={detalle.producto?.nombre ?? 'Producto'}
                        />
                        
                        <div className="flex-1 flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                {/* LA CANTIDAD */}
                                <span className="bg-slate-100 text-slate-700 font-black text-xl px-3 py-1 rounded-lg">
                                    {detalle.cantidad}x
                                </span>
                                <h2 className="text-slate-800 font-bold text-lg leading-tight">
                                    {detalle.producto.nombre}
                                </h2>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* BOTONERA */}
            <div className="bg-slate-50 p-4 border-t border-slate-100 mt-auto">
                <div className="grid gap-2">
                    {(user?.rolPrincipal === "ROLE_ADMIN" || user?.rolPrincipal === "ROLE_CAMARERO") && pedido.estado === "PENDIENTE" && (
                        <button 
                            className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex justify-center items-center gap-2" 
                            onClick={() => mutationCocinarPedido.mutate()}
                        >
                            <span className="text-xl">👨‍🍳</span> Enviar a la cocina
                        </button>
                    )} 
                    
                    {(user?.rolPrincipal === "ROLE_ADMIN" || user?.rolPrincipal === "ROLE_CAMARERO") && (
                        <button 
                            className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex justify-center items-center gap-2" 
                            onClick={() => handleEditarPedido(pedido.id)}
                        >
                            Editar
                        </button>
                    )}

                    {(user?.rolPrincipal === "ROLE_ADMIN" || user?.rolPrincipal === "ROLE_COCINERO") && pedido.estado === "EN_COCINA" && (
                        <>
                            <div className="flex gap-2">
                                {[5, 10].map((minutos) => (
                                    <button
                                        key={minutos}
                                        type="button"
                                        disabled={mutationActualizarDemora.isPending}
                                        className="flex-1 bg-amber-100 hover:bg-amber-200 disabled:opacity-50 text-amber-900 font-bold py-2 px-3 rounded-xl transition-colors"
                                        onClick={() => mutationActualizarDemora.mutate(minutos)}
                                    >
                                        +{minutos} min
                                    </button>
                                ))}
                            </div>
                            <button
                                className="bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex justify-center items-center gap-2"
                                onClick={() => mutationEntregarPedido.mutate()}
                            >
                                Llamar Camarero
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export default PedidoCard