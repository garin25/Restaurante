import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/axiosConfig';
import type { DetallePedido } from '../interfaces/detallePedido.interface';
import type { Producto } from '../interfaces/producto.interface';
import type { SendPedido } from '../interfaces/send.pedido.interface';
import CategoriaPlatos from '../components/CategoriaPlatos';
import { agruparProductosPorCategoria } from '../utils/productosPorCategoria';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

export const EditarPedido = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const { id } = useParams(); // Sacamos el ID de la URL


  const { data: productos, isLoading: isLoadingProductos } = useQuery({
        queryKey: ['platos', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get('/api/rest/platos');
            return response.data;
        }
    });
    

   const buscarPedidoPorId = async (pedidoId: number) => {
        const res = await api.get('/api/rest/pedido/' + pedidoId);
        return res.data;
    };


    // 1. Buscamos el pedido original aislado por restauranteId
    const { data: pedidoOriginal, isLoading } = useQuery({
        queryKey: ['pedido', user?.restauranteId, id],
        enabled: !!user?.restauranteId && !!id,
        queryFn: () => buscarPedidoPorId(Number(id)),
    });

    // 2. Nuestro "borrador" local donde el usuario va a jugar
    const [detallesBorrador, setDetallesBorrador] = useState<DetallePedido[]>([]);

    // 3. Cuando el pedidoOriginal llega de la BBDD, copiamos sus detalles al borrador
    useEffect(() => {
        if (pedidoOriginal) {
            setDetallesBorrador(pedidoOriginal.detalles);
        }
    }, [pedidoOriginal]);

    const getProducto = (idProducto: number): Producto | undefined => {
        return productos?.find((plato: Producto) => plato.id === idProducto);
    };
    const getPrecioProducto = (idProducto: number) => {
        return getProducto(idProducto)?.precio;
    };
    const getNombreProducto = (idProducto: number) => {
        return getProducto(idProducto)?.nombre;
    };

const guardarCambios = async () => {
    console.log("Guardar cambios");
    
    // 1. Mapeamos los datos exactamente como los espera el DetalleEditDTO
    const detallesFormateados = detallesBorrador.map(detalle => {
        const esNuevo = detalle.id > 1000000; 
        return {
            id: esNuevo ? null : detalle.id, 
            idProducto: detalle.producto.id,
            cantidad: detalle.cantidad
        };
    });

    // 2. Lo envolvemos para que coincida con PedidoEditDTO
    const payloadFinal = {
        detalles: detallesFormateados
    };
    
    // 3. Enviamos el PUT
    //si se edito bien lanzar una notificacion de exito, si no se edito lanzar una notificacion de error
    try {
        await api.put(`/api/camarero/editar/pedido/${id}`, payloadFinal);
        queryClient.invalidateQueries({ queryKey: ['pedido', user?.restauranteId, id] });
        queryClient.invalidateQueries({ queryKey: ['pedidos', user?.restauranteId] });
        toast.success("Pedido editado con éxito", {
            duration: 4000,
            icon: '✅',
        });
    } catch (error) {
        toast.error("Error al editar el pedido", {
            duration: 4000,
            icon: '❌',
        });
    }
};

    if (isLoading) return <p>Cargando pedido...</p>;

    // Función reutilizable para cambiar cantidad: input directo, increment o decrement
    const handleChangeCantidad = (event: React.ChangeEvent<HTMLInputElement> | { action: 'increment' | 'decrement' }, idDetalle: number) => {
        let newValue: number;

        // Determinar el nuevo valor según el tipo de operación
        if ('action' in event) {
            // Operación de increment/decrement
            const currentDetalle = detallesBorrador.find(d => d.id === idDetalle);
            if (!currentDetalle) return;
            newValue = event.action === 'increment' ? currentDetalle.cantidad + 1 : currentDetalle.cantidad - 1;
        } else {
            // Cambio directo desde el input
            newValue = Number(event.target.value);
        }

        // Validar que sea un número válido y >= 1
        if (!isNaN(newValue) && newValue >= 1) {
            setDetallesBorrador(prevBorrador => prevBorrador.map(detalle => {
                if (detalle.id === idDetalle) {
                    return {
                        ...detalle,
                        cantidad: newValue,
                        subtotal: newValue * detalle.producto.precio
                    };
                }
                return detalle;
            }));
        }
    };
    const eliminarProducto = (idProducto: number) => {
        console.log("Productos antes de eliminar", detallesBorrador);
        setDetallesBorrador(prev => prev.filter(detalle => detalle.producto.id !== idProducto));
        console.log("Productos despues de eliminar", detallesBorrador);
    };

    const agregarProducto = (producto: SendPedido) => {
        const encontrado = getProducto(producto.idProducto);
        setDetallesBorrador(prev => [...prev, {
            id: Date.now(), // Generamos un ID temporal para el detalle (en el backend se reemplazará por el real)
            cantidad: producto.cantidad,
            subtotal: producto.cantidad * getPrecioProducto(producto.idProducto)!, // Calculamos el subtotal usando el precio del producto
            producto: {
                id: producto.idProducto,
                nombre: getNombreProducto(producto.idProducto)!,
                imagenUrl: encontrado?.imagenUrl ?? "",
                descripcion: encontrado?.descripcion ?? "",
                ingredientes: [],
                precio: getPrecioProducto(producto.idProducto)!,
                tiempoDeCoccion: encontrado?.tiempoDeCoccion ?? 0,
                categoria: encontrado?.categoria ?? null
            }
        }]);
    }
    const productosAMostrar = productos?.filter((plato: Producto) =>
        !detallesBorrador.some(detalle => detalle.producto.id === plato.id)
    );
    const gruposAMostrar = agruparProductosPorCategoria(productosAMostrar);
    return (
        <>
        <button
            onClick={() => window.history.back()}
            className="fixed top-4 left-70 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-2 px-4 rounded-full shadow-md transition-transform transform hover:scale-110"
            title="Volver"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
        </button>
            <div className="max-w-4xl mx-auto p-6 bg-white rounded-xl shadow-lg border border-slate-100">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-3xl font-extrabold text-slate-800">
                        Editar Pedido <span className="text-blue-600">#{id}</span>
                    </h1>
                </div>

                {/* Contenedor con overflow por si la pantalla es muy pequeña (móviles) */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 mb-6 shadow-sm">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-100 text-slate-600 uppercase text-xs font-bold tracking-wider">
                            <tr>
                                <th className="py-4 px-4 text-center w-24">Cantidad</th>
                                <th className="py-4 px-4">Producto</th>
                                <th className="py-4 px-4">Subtotal</th>
                                <th className="py-4 px-4 text-center">Acciones</th>
                                <th className="py-4 px-4 text-center">Eliminar</th>
                            </tr>
                        </thead>
                        <tbody className="text-slate-700 text-sm">
                            {detallesBorrador.map((detalle) => (
                                <tr
                                    key={detalle.id || `prod-${detalle.producto.id}`}
                                    className="border-b border-slate-200 hover:bg-slate-50 transition-colors duration-200"
                                >
                                    <td className="py-3 px-4 text-center">
                                        <input
                                            type="number"
                                            value={detalle.cantidad}
                                            onChange={(e) => handleChangeCantidad(e, detalle.id)}
                                            min="1"
                                            className="w-16 border border-slate-300 rounded-lg px-2 py-1.5 text-center font-medium focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all"
                                        />
                                    </td>
                                    <td className="py-3 px-4 font-semibold text-slate-800">
                                        {detalle.producto.nombre}
                                    </td>
                                    <td className="py-3 px-4 font-bold text-slate-600">
                                        ${detalle.subtotal}
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="flex justify-center gap-2">
                                            <button
                                                onClick={() => handleChangeCantidad({ action: 'decrement' }, detalle.id)}
                                                className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold w-8 h-8 rounded-full flex items-center justify-center transition-transform transform hover:scale-110 active:scale-95"
                                                title="Quitar uno"
                                            >
                                                -
                                            </button>
                                            <button
                                                onClick={() => handleChangeCantidad({ action: 'increment' }, detalle.id)}
                                                className="bg-blue-100 hover:bg-blue-200 text-blue-700 font-bold w-8 h-8 rounded-full flex items-center justify-center transition-transform transform hover:scale-110 active:scale-95"
                                                title="Agregar uno"
                                            >
                                                +
                                            </button>
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <button
                                            onClick={() => eliminarProducto(detalle.producto.id)}
                                            className="bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-700 font-bold w-8 h-8 rounded-lg flex items-center justify-center mx-auto transition-all transform hover:scale-110"
                                            title="Eliminar producto del pedido"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="flex justify-end mt-4">
                    <button
                        className="bg-blue-600 text-white px-6 py-2.5 font-bold rounded-xl shadow-md hover:bg-blue-700 hover:shadow-lg transition-all transform hover:-translate-y-0.5"
                        onClick={guardarCambios}
                    >
                        Guardar Cambios
                    </button>
                </div>
            </div>
            {isLoadingProductos && <p>Cargando Productos...</p>}
            {!isLoadingProductos && productosAMostrar && (<p className="text-center text-2xl font-bold mb-6 text-slate-800 px-4 m-8">Clickee el producto a agregar</p>)}
            {!isLoadingProductos && gruposAMostrar.map((grupo) => (
                <CategoriaPlatos
                    key={grupo.key}
                    titulo={grupo.titulo}
                    productos={grupo.productos}
                    cantidadDe={() => 0}
                    actualizarCantidad={(idProducto, cantidad) => {
                        if (cantidad > 0) agregarProducto({ idProducto, cantidad });
                    }}
                />
            ))}
        </>

    );
}