import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/axiosConfig';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { useForm, useFieldArray } from 'react-hook-form'; // <-- Importar useFieldArray
import { useAuth } from '../context/AuthContext';

// Sub-esquema para cada fila de la receta
// 1. EL ESQUEMA DE VALIDACIÓN (Sin coerce)
const ingredienteCantidadSchema = z.object({
    // CAMBIO: z.number() en lugar de z.coerce.number()
    ingredienteId: z.number().min(1, 'Selecciona un ingrediente'),
    cantidad: z.number()
});

const productoSchema = z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 letras'),
    descripcion: z.string().min(5, 'Añade una descripción más larga'),
    imagenUrl: z.string().min(5, 'Añade una url más larga'),
    precio: z.number().min(1, 'El precio debe ser mayor a 0'),
    tipoPlato: z.string().min(1, 'Selecciona un tipo de producto'),

    // CAMBIOS CLAVE PARA BEBIDAS:
    // El mínimo pasa a ser 0 (Las bebidas tardan 0 minutos en cocinarse)
    tiempoDeCoccion: z.number().min(0, 'El tiempo no puede ser negativo'),

    ingredientes: z.array(ingredienteCantidadSchema)
});

type ProductoFormData = z.infer<typeof productoSchema>;

const FormPlato = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    const {
        register,
        control, // <-- Necesitamos 'control' para el useFieldArray
        handleSubmit,
        formState: { errors, isSubmitting },
        reset
    } = useForm<ProductoFormData>({
        resolver: zodResolver(productoSchema),
        defaultValues: {
            ingredientes: [], // ¡Fundamental para que Zod reciba el array vacío!
            tiempoDeCoccion: 0
        }
    });

    // LA MAGIA DE LOS ARRAYS DINÁMICOS
    const { fields, append, remove } = useFieldArray({
        control,
        name: "ingredientes" // Debe coincidir exactamente con el nombre en tu Zod schema
    });

   const { data, isLoading, isError } = useQuery({
        queryKey: ['recursos', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get('/api/rest/recursos');
            return response.data;
        }
    });

    const crearPlatoMutation = useMutation({
        mutationFn: async (nuevoPlato: ProductoFormData) => {
            const response = await api.post('/api/rest/platos', nuevoPlato);
            return response.data;
        },
        onSuccess: () => {
            alert("¡Plato creado con éxito!");
            reset();
            queryClient.invalidateQueries({ queryKey: ['platos', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al crear plato:", error);
            alert("Hubo un error al crear el plato");
        }
    });

    const onSubmit = (formData: ProductoFormData) => {
        // Si la ejecución llega aquí, Zod ya garantizó que los datos son perfectos.
        crearPlatoMutation.mutate(formData);
    };

    if (isLoading) return <p className="text-center p-8 text-slate-500 font-bold">Cargando Recursos...</p>;
    if (isError || !data) return <p className="text-center p-8 text-red-500">Error al cargar los recursos.</p>;

    return (
        <div className="max-w-3xl mx-auto p-6 bg-white rounded-xl shadow-md">
            <h1 className="text-3xl font-bold mb-6 text-slate-800">Crear Nuevo Plato</h1>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Nombre del Plato</label>
                        <input
                            {...register('nombre')}
                            type="text"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        />
                        {errors.nombre && <p className="text-red-500 text-sm mt-1">{errors.nombre.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Tipo de Plato</label>
                        <select
                            {...register('tipoPlato')} // Ya no tiene valueAsNumber
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        >
                            <option value="">Seleccione un tipo...</option>
                            {/* Mapeamos directamente el string del Enum */}
                            {data.tiposPlato.map((tipoEnum: string) => (
                                <option key={tipoEnum} value={tipoEnum}>
                                    {tipoEnum}
                                </option>
                            ))}
                        </select>
                        {errors.tipoPlato && <p className="text-red-500 text-sm mt-1">{errors.tipoPlato.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Precio ($)</label>
                        {/* CAMBIO: Agregamos valueAsNumber: true */}
                        <input
                            {...register('precio', { valueAsNumber: true })}
                            type="number"
                            step="0.01"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        />
                        {errors.precio && <p className="text-red-500 text-sm mt-1">{errors.precio.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Tiempo de Cocción (minutos)</label>
                        {/* CAMBIO: Agregamos valueAsNumber: true */}
                        <input
                            {...register('tiempoDeCoccion', { valueAsNumber: true })}
                            type="number"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        />
                        {errors.tiempoDeCoccion && <p className="text-red-500 text-sm mt-1">{errors.tiempoDeCoccion.message}</p>}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Descripción</label>
                    <textarea
                        {...register('descripcion')}
                        className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        rows={3}
                    />
                    {errors.descripcion && <p className="text-red-500 text-sm mt-1">{errors.descripcion.message}</p>}
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Imagen URL</label>
                    <textarea
                        {...register('imagenUrl')}
                        className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        rows={3}
                    />
                    {errors.imagenUrl && <p className="text-red-500 text-sm mt-1">{errors.imagenUrl.message}</p>}
                </div>

                {/* LA NUEVA SECCIÓN DE INGREDIENTES Y CANTIDADES */}
                <div className="border border-gray-200 rounded-lg p-4 bg-slate-50">
                    <div className="flex justify-between items-center mb-4">
                        <label className="block text-sm font-bold text-gray-700">
                            Receta (Ingredientes y Cantidades)
                        </label>
                        {/* Botón para agregar una nueva fila */}
                        <button
                            type="button"
                            onClick={() => append({ ingredienteId: 0, cantidad: 0 })}
                            className="bg-slate-800 text-white px-3 py-1 rounded text-sm hover:bg-slate-700"
                        >
                            + Añadir Ingrediente
                        </button>
                    </div>

                    {/* Mostramos error si intentan guardar sin ingredientes */}
                    {errors.ingredientes?.root && (
                        <p className="text-red-500 text-sm mb-3">{errors.ingredientes.root.message}</p>
                    )}

                    <div className="space-y-3">
                        {fields.map((field, index) => (
                            <div key={field.id} className="flex gap-3 items-start">

                                {/* SELECT DEL INGREDIENTE */}
                                <div className="flex-1">
                                    <select
                                        {...register(`ingredientes.${index}.ingredienteId`, { valueAsNumber: true })}
                                        className="..."
                                    >
                                        <option value="0">Seleccione ingrediente...</option>
                                        {data?.ingredientes.map((ing: any) => (
                                            <option key={ing.id} value={ing.id}>{ing.nombre}</option>
                                        ))}
                                    </select>
                                    {errors.ingredientes?.[index]?.ingredienteId && (
                                        <p className="text-red-500 text-xs mt-1">
                                            {errors.ingredientes[index]?.ingredienteId?.message}
                                        </p>
                                    )}
                                </div>

                                {/* INPUT DE CANTIDAD */}
                                <div className="w-32">
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="Cant."
                                        {...register(`ingredientes.${index}.cantidad`, { valueAsNumber: true })}
                                        className="w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500"
                                    />
                                    {errors.ingredientes?.[index]?.cantidad && (
                                        <p className="text-red-500 text-xs mt-1">
                                            {errors.ingredientes[index]?.cantidad?.message}
                                        </p>
                                    )}
                                </div>

                                {/* BOTÓN DE ELIMINAR FILA */}
                                <button
                                    type="button"
                                    onClick={() => remove(index)}
                                    className="bg-red-100 text-red-600 p-2 rounded hover:bg-red-200"
                                    title="Quitar ingrediente"
                                >
                                    ✕
                                </button>
                            </div>
                        ))}

                        {fields.length === 0 && (
                            <p className="text-sm text-gray-500 italic text-center py-4">
                                No hay ingredientes en la receta. Haz clic en "+ Añadir Ingrediente".
                            </p>
                        )}
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full py-3 px-4 rounded-md text-white font-bold transition-colors ${isSubmitting ? 'bg-orange-300 cursor-not-allowed' : 'bg-orange-500 hover:bg-orange-600'
                        }`}
                >
                    {isSubmitting ? 'Guardando...' : 'Guardar Plato'}
                </button>

            </form>
        </div>
    );
};

export default FormPlato;