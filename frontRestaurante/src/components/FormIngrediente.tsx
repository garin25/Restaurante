import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/axiosConfig';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useForm} from 'react-hook-form'; 
import { useAuth } from '../context/AuthContext';

const ingredienteSchema = z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 letras'),
    stockActual: z.number().min(1, 'El stock actual debe ser mayor a 0'),
    stockMinimo: z.number().min(0, 'El stock mínimo debe ser un número no negativo'),
    tipo: z.string().min(1, 'Selecciona un tipo de plato'),
});

type IngredienteFormData = z.infer<typeof ingredienteSchema>;

const FormIngrediente = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
        reset
    } = useForm<IngredienteFormData>({
        resolver: zodResolver(ingredienteSchema)
    });

    

    const { data, isLoading, isError } = useQuery({
        queryKey: ['recursos', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get('/api/rest/recursos');
            return response.data;
        }
    });

    const crearIngredienteMutation = useMutation({
        mutationFn: async (nuevoIngrediente: IngredienteFormData) => {
            const response = await api.post('/api/rest/ingredientes', nuevoIngrediente);
            return response.data;
        },
        onSuccess: () => {
            alert("Ingrediente creado con éxito!");
            reset();
            // Invalidamos 'recursos' (que alimenta el select de FormPlato) y 'ingredientes' (para alertas de bajo stock)
            queryClient.invalidateQueries({ queryKey: ['recursos', user?.restauranteId] });
            queryClient.invalidateQueries({ queryKey: ['ingredientes', user?.restauranteId] });
        },
        onError: (error) => {
            console.error("Error al crear ingrediente:", error);
            alert("Hubo un error al crear el ingrediente");
        }
    });
    
    const onSubmit = (formData: IngredienteFormData) => {
        // Si la ejecución llega aquí, Zod ya garantizó que los datos son perfectos.
        crearIngredienteMutation.mutate(formData);
    };

    if (isLoading) return <p className="text-center p-8 text-slate-500 font-bold">Cargando Recursos...</p>;
    if (isError || !data) return <p className="text-center p-8 text-red-500">Error al cargar los recursos.</p>;

    return (
        <div className="max-w-3xl mx-auto p-6 bg-white rounded-xl shadow-md">
            <h1 className="text-3xl font-bold mb-6 text-slate-800 md:font-semibold">Crear Nuevo Ingrediente</h1>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Nombre del Ingrediente</label>
                        <input
                            {...register('nombre')}
                            type="text"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        />
                        {errors.nombre && <p className="text-red-500 text-sm mt-1">{errors.nombre.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Tipo de Ingrediente</label>
                        <select
                            {...register('tipo')} // Ya no tiene valueAsNumber
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        >
                            <option value="">Seleccione un tipo...</option>
                            {/* Mapeamos directamente el string del Enum */}
                            {data.tiposIngrediente.map((tipoEnum: string) => (
                                <option key={tipoEnum} value={tipoEnum}>
                                    {tipoEnum}
                                </option>
                            ))}
                        </select>
                        {errors.tipo && <p className="text-red-500 text-sm mt-1">{errors.tipo.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Stock Actual</label>
                        {/* CAMBIO: Agregamos valueAsNumber: true */}
                        <input
                            {...register('stockActual', { valueAsNumber: true })}
                            type="number"
                            step="0.01"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        />
                        {errors.stockActual && <p className="text-red-500 text-sm mt-1">{errors.stockActual.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Stock Minimo</label>
                        <input
                            {...register('stockMinimo', { valueAsNumber: true })}
                            type="number"
                            step="0.01"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        />
                        {errors.stockMinimo && <p className="text-red-500 text-sm mt-1">{errors.stockMinimo.message}</p>}
                    </div>

                </div>
                
                <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full py-3 px-4 rounded-md text-white font-bold transition-colors ${isSubmitting ? 'bg-orange-300 cursor-not-allowed' : 'bg-orange-500 hover:bg-orange-600'
                        }`}
                >
                    {isSubmitting ? 'Guardando...' : 'Guardar Ingrediente'}
                </button>

            </form>
        </div>
    );
};

export default FormIngrediente;