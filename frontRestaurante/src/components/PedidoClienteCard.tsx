import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from "../api/axiosConfig";
import type { Pedido } from "../interfaces/pedido.interface";
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface Props {
    pedido: Pedido,
}
export const PedidoClienteCard = ({ pedido }: Props) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

   const cancelarPedido = async () => {
        const response = await api.delete(`/api/rest/pedido/${pedido.id}`);
        return response.data;
    }
   const mutationCancelarPedido = useMutation({
        mutationFn: cancelarPedido,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al cancelar:", error);
        }
    });
    // Un pequeño diccionario visual para que el estado se vea bonito para el cliente
    const configEstado: any = {
        PENDIENTE: { texto: "Recibido", color: "bg-amber-100 text-amber-700", icono: "📝" },
        EN_COCINA: { texto: "Preparando...", color: "bg-blue-100 text-blue-700", icono: "👨‍🍳" },
        LISTO: { texto: "Listo para entregar", color: "bg-green-100 text-green-700", icono: "✅" }
    };

    const estadoActual = configEstado[pedido.estado] || configEstado.PENDIENTE;

    const handleEditarPedido = (idPedido: number) => {
        navigate(`/pedido/${idPedido}`);
    };
    return (
        // 1. Agregamos 'flex flex-col h-full' al contenedor principal
        <div className="w-full max-w-md mx-auto bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden hover:shadow-md transition-shadow flex flex-col h-full">

            {/* CABECERA: Amigable, con el estado bien claro */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Orden #{pedido.id}
                    </p>
                    <p className="text-sm font-semibold text-slate-600">
                        {pedido.fecha}
                    </p>
                </div>
                <div className={`px-4 py-2 rounded-2xl flex items-center gap-2 font-bold text-sm shadow-sm ${estadoActual.color}`}>
                    <span>{estadoActual.icono}</span>
                    {estadoActual.texto}
                </div>
            </div>

            {/* LISTA DE PLATOS: 
        2. Agregamos 'flex-1' aquí. Esto le dice a esta sección: 
        "Expándete y ocupa todo el espacio vertical sobrante" 
    */}
            <div className="p-5 flex flex-col gap-4 flex-1">
                {pedido.detalles.map((detalle) => (
                    <div key={detalle.id} className="flex items-start justify-between gap-3">
                        <div className="flex gap-3 items-center">
                            <div className="bg-slate-100 text-slate-600 font-bold w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                                {detalle.cantidad}
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-800 leading-tight">
                                    {detalle.producto.nombre}
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                                    {detalle.producto.descripcion}
                                </p>
                            </div>
                        </div>

                        <p className="font-semibold text-slate-700 whitespace-nowrap">
                            ${detalle.subtotal || (detalle.producto.precio * detalle.cantidad)}
                        </p>
                    </div>
                ))}
            </div>

            {/* TOTAL Y ACCIONES DEL CLIENTE: 
        3. Agregamos 'mt-auto' (margin-top: auto) por seguridad.
        Esto empuja el contenedor violentamente hacia abajo.
    */}
            <div className="bg-slate-800 text-white p-5 mt-auto">
                <div className="flex justify-between items-center mb-4">
                    <span className="text-slate-300 font-medium">Total pagado</span>
                    <span className="text-2xl font-black">${pedido.precioFinal}</span>
                </div>

                {/* Agrupamos los botones en un flex-col para que el margen se aplique bien entre ellos */}
                <div className="flex flex-col gap-3">
                    {pedido.estado === "PENDIENTE" && (
                        <button onClick={() => mutationCancelarPedido.mutate()} className="w-full bg-white/10 hover:bg-white/20 text-white font-semibold py-3 rounded-xl transition-colors border border-white/20">
                            Cancelar Pedido
                        </button>
                    )}
                    <button
                        className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-4 rounded-xl shadow-sm transition-transform active:scale-95 flex justify-center items-center gap-2"
                        onClick={() => handleEditarPedido(pedido.id)}
                    >
                        Editar
                    </button>
                </div>
            </div>
        </div>
    );
};