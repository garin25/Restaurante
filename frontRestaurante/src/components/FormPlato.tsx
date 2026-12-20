import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/axiosConfig';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useForm, useFieldArray } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../utils/errorMessage';
import type { Categoria, Producto } from '../interfaces/producto.interface';

const ingredienteCantidadSchema = z.object({
    ingredienteId: z.number().min(1, 'Selecciona un ingrediente'),
    cantidad: z.number().min(1, 'La cantidad debe ser mayor a 0'),
});

const productoSchema = z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 letras'),
    descripcion: z.string().min(5, 'Añade una descripción más larga'),
    imagenUrl: z.string().min(5, 'Subí una imagen o ingresá una URL válida'),
    precio: z.number().min(1, 'El precio debe ser mayor a 0'),
    categoriaId: z.number().min(1, 'Selecciona una categoría'),
    tiempoDeCoccion: z.number().min(0, 'El tiempo no puede ser negativo'),
    ingredientes: z.array(ingredienteCantidadSchema),
});

type ProductoFormData = z.infer<typeof productoSchema>;

interface FormPlatoProps {
    productoAEditar?: Producto | null;
    onCancelEdit?: () => void;
}

const FormPlato = ({ productoAEditar, onCancelEdit }: FormPlatoProps) => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [subiendoImagen, setSubiendoImagen] = useState(false);

    const {
        register,
        control,
        handleSubmit,
        setValue,
        watch,
        formState: { errors, isSubmitting },
        reset,
    } = useForm<ProductoFormData>({
        resolver: zodResolver(productoSchema),
        defaultValues: {
            ingredientes: [],
            tiempoDeCoccion: 0,
            categoriaId: 0,
            imagenUrl: '',
        },
    });

    const imagenUrlActual = watch('imagenUrl');

    const { fields, append, remove } = useFieldArray({
        control,
        name: 'ingredientes',
    });

    useEffect(() => {
        if (!productoAEditar) {
            reset({
                ingredientes: [],
                tiempoDeCoccion: 0,
                categoriaId: 0,
                imagenUrl: '',
            });
            return;
        }

        reset({
            nombre: productoAEditar.nombre,
            descripcion: productoAEditar.descripcion,
            precio: productoAEditar.precio,
            categoriaId: productoAEditar.categoria?.id ?? 0,
            imagenUrl: productoAEditar.imagenUrl ?? '',
            tiempoDeCoccion: productoAEditar.tiempoDeCoccion ?? 0,
            ingredientes: (productoAEditar.ingredientes ?? []).map((ingrediente) => ({
                ingredienteId: ingrediente.ingrediente.id,
                cantidad: ingrediente.cantidad,
            })),
        });
    }, [productoAEditar, reset]);

    const { data, isLoading, isError } = useQuery({
        queryKey: ['recursos', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get('/api/rest/recursos');
            return response.data;
        },
    });

    const handleSubirFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const archivo = e.target.files?.[0];
        if (!archivo) return;

        const formData = new FormData();
        formData.append('file', archivo);

        setSubiendoImagen(true);
        try {
            const response = await api.post('/api/rest/imagenes/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setValue('imagenUrl', response.data.url, { shouldValidate: true });
            toast.success('Foto subida a Cloudinary');
        } catch (err: unknown) {
            toast.error(extraerMensajeError(err, 'No se pudo subir la imagen'));
        } finally {
            setSubiendoImagen(false);
            e.target.value = '';
        }
    };

    const guardarPlatoMutation = useMutation({
        mutationFn: async (plato: ProductoFormData) => {
            const response = productoAEditar
                ? await api.put(`/api/rest/productos/${productoAEditar.id}`, plato)
                : await api.post('/api/rest/platos', plato);
            return response.data;
        },
        onSuccess: () => {
            toast.success(productoAEditar ? '¡Plato actualizado con éxito!' : '¡Plato creado con éxito!');
            if (productoAEditar) {
                onCancelEdit?.();
            } else {
                reset();
            }
            queryClient.invalidateQueries({ queryKey: ['platos', user?.restauranteId] });
        },
        onError: (error: unknown) => {
            console.error('Error al guardar plato:', error);
            toast.error(extraerMensajeError(error, 'Hubo un error al guardar el plato'));
        },
    });

    const onSubmit = (formData: ProductoFormData) => {
        guardarPlatoMutation.mutate(formData);
    };

    if (isLoading) return <p className="text-center p-8 text-slate-500 font-bold">Cargando Recursos...</p>;
    if (isError || !data) return <p className="text-center p-8 text-red-500">Error al cargar los recursos.</p>;

    const categorias: Categoria[] = data.categorias ?? [];

    return (
        <div className="max-w-3xl mx-auto mb-8 rounded-xl bg-white p-4 shadow-md sm:p-6">
            <div className="mb-4">
                <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl md:font-semibold">
                    {productoAEditar ? `Editar Plato: ${productoAEditar.nombre}` : 'Crear Nuevo Plato'}
                </h1>
                <p className="mt-1 text-sm text-slate-500">Recordá crear los ingredientes necesarios antes de crear un producto.</p>
            </div>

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
                        <label className="block text-sm font-medium text-gray-700">Categoría</label>
                        <select
                            {...register('categoriaId', { valueAsNumber: true })}
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        >
                            <option value={0}>Seleccione una categoría...</option>
                            {categorias.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.nombre}
                                </option>
                            ))}
                        </select>
                        {categorias.length === 0 && (
                            <p className="text-amber-600 text-xs mt-1">
                                Creá al menos una categoría arriba antes de guardar un plato.
                            </p>
                        )}
                        {errors.categoriaId && <p className="text-red-500 text-sm mt-1">{errors.categoriaId.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Precio ($)</label>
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

                <div className="space-y-3">
                    <label className="block text-sm font-medium text-gray-700">Foto del Plato (Cloudinary)</label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold rounded-md cursor-pointer transition-colors">
                            <Upload className="w-4 h-4" />
                            {subiendoImagen ? 'Subiendo foto...' : 'Seleccionar y subir foto'}
                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={handleSubirFoto}
                                disabled={subiendoImagen}
                                className="hidden"
                            />
                        </label>
                        <input
                            {...register('imagenUrl')}
                            type="text"
                            placeholder="O pegá la URL de imagen..."
                            className="flex-1 border border-gray-300 rounded-md p-2 text-sm"
                        />
                    </div>
                    {imagenUrlActual && (
                        <div className="mt-2">
                            <img
                                src={imagenUrlActual}
                                alt="Vista previa del plato"
                                className="w-40 h-28 object-cover rounded-lg border border-slate-200 shadow-sm"
                            />
                        </div>
                    )}
                    {errors.imagenUrl && <p className="text-red-500 text-sm mt-1">{errors.imagenUrl.message}</p>}
                </div>

                <div className="border border-gray-200 rounded-lg p-4 bg-slate-50">
                    <div className="flex justify-between items-center mb-4">
                        <label className="block text-sm font-bold text-gray-700">
                            Receta (Ingredientes y Cantidades)
                        </label>
                        <button
                            type="button"
                            onClick={() => append({ ingredienteId: 0, cantidad: 1 })}
                            className="bg-slate-800 text-white px-3 py-1 rounded text-sm hover:bg-slate-700"
                        >
                            + Añadir Ingrediente
                        </button>
                    </div>

                    {errors.ingredientes?.root && (
                        <p className="text-red-500 text-sm mb-3">{errors.ingredientes.root.message}</p>
                    )}

                    <div className="space-y-3">
                        {fields.map((field, index) => (
                            <div key={field.id} className="flex gap-3 items-start">
                                <div className="flex-1">
                                    <select
                                        {...register(`ingredientes.${index}.ingredienteId`, { valueAsNumber: true })}
                                        className="w-full border border-gray-300 rounded-md p-2 bg-white"
                                    >
                                        <option value={0}>Seleccione ingrediente...</option>
                                        {data?.ingredientes.map((ing: { id: number; nombre: string }) => (
                                            <option key={ing.id} value={ing.id}>
                                                {ing.nombre}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.ingredientes?.[index]?.ingredienteId && (
                                        <p className="text-red-500 text-xs mt-1">
                                            {errors.ingredientes[index]?.ingredienteId?.message}
                                        </p>
                                    )}
                                </div>

                                <div className="w-32">
                                    <input
                                        type="number"
                                        step="1"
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

                <div className={onCancelEdit ? 'grid grid-cols-2 gap-3' : ''}>
                    {onCancelEdit && (
                        <button
                            type="button"
                            disabled={isSubmitting || guardarPlatoMutation.isPending || subiendoImagen}
                            onClick={onCancelEdit}
                            className="min-h-12 rounded-md border border-slate-200 px-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={isSubmitting || guardarPlatoMutation.isPending || subiendoImagen}
                        className={`min-h-12 w-full rounded-md px-4 py-3 font-bold text-white transition-colors ${
                            isSubmitting || guardarPlatoMutation.isPending || subiendoImagen
                                ? 'bg-orange-300 cursor-not-allowed'
                                : 'bg-orange-500 hover:bg-orange-600'
                        }`}
                    >
                        {isSubmitting || guardarPlatoMutation.isPending
                            ? 'Guardando...'
                            : productoAEditar
                                ? 'Guardar Cambios'
                                : 'Guardar Plato'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default FormPlato;
