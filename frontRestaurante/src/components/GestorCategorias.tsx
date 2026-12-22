import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Pencil, Trash2, Plus, X } from 'lucide-react';
import { api } from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../utils/errorMessage';
import type { Categoria } from '../interfaces/producto.interface';

const categoriaSchema = z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(80, 'Máximo 80 caracteres'),
    descripcion: z.string().max(255, 'Máximo 255 caracteres').optional(),
    orden: z.number().int('Debe ser un número entero').min(0, 'El orden no puede ser negativo'),
    activa: z.boolean(),
});

type CategoriaFormData = z.infer<typeof categoriaSchema>;

const GestorCategorias = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [editando, setEditando] = useState<Categoria | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<CategoriaFormData>({
        resolver: zodResolver(categoriaSchema),
        defaultValues: {
            nombre: '',
            descripcion: '',
            orden: 0,
            activa: true,
        },
    });

    const { data: categorias = [], isLoading, isError } = useQuery<Categoria[]>({
        queryKey: ['categorias', user?.restauranteId],
        enabled: !!user?.restauranteId,
        queryFn: async () => {
            const response = await api.get('/api/rest/categorias');
            return response.data;
        },
    });

    const invalidarCaches = () => {
        queryClient.invalidateQueries({ queryKey: ['categorias', user?.restauranteId] });
        queryClient.invalidateQueries({ queryKey: ['recursos', user?.restauranteId] });
        queryClient.invalidateQueries({ queryKey: ['platos', user?.restauranteId] });
    };

    const guardarMutation = useMutation({
        mutationFn: async (formData: CategoriaFormData) => {
            if (editando) {
                const res = await api.put(`/api/rest/categorias/${editando.id}`, formData);
                return res.data;
            }
            const res = await api.post('/api/rest/categorias', formData);
            return res.data;
        },
        onSuccess: () => {
            toast.success(editando ? 'Categoría actualizada' : 'Categoría creada');
            cancelarEdicion();
            invalidarCaches();
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'Error al guardar la categoría'));
        },
    });

    const eliminarMutation = useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/api/rest/categorias/${id}`);
        },
        onSuccess: () => {
            toast.success('Categoría eliminada');
            invalidarCaches();
        },
        onError: (err: unknown) => {
            toast.error(extraerMensajeError(err, 'No se pudo eliminar la categoría'));
        },
    });

    const iniciarEdicion = (categoria: Categoria) => {
        setEditando(categoria);
        reset({
            nombre: categoria.nombre,
            descripcion: categoria.descripcion ?? '',
            orden: categoria.orden ?? 0,
            activa: categoria.activa,
        });
    };

    const cancelarEdicion = () => {
        setEditando(null);
        reset({
            nombre: '',
            descripcion: '',
            orden: 0,
            activa: true,
        });
    };

    const onSubmit = (formData: CategoriaFormData) => {
        guardarMutation.mutate(formData);
    };

    return (
        <div className="max-w-3xl mx-auto p-6 bg-white rounded-xl shadow-md mb-8">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-slate-800 md:font-semibold">
                    {editando ? `Editar Categoría: ${editando.nombre}` : 'Gestión de Categorías'}
                </h2>
                {editando && (
                    <button
                        type="button"
                        onClick={cancelarEdicion}
                        className="flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200"
                    >
                        <X className="w-4 h-4" /> Cancelar edición
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mb-8 pb-6 border-b border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700">Nombre de Categoría</label>
                        <input
                            {...register('nombre')}
                            type="text"
                            placeholder="Ej: Pizzas, Bebidas, Postres"
                            className="mt-1 w-full border border-gray-300 rounded-md p-2 focus:ring-orange-500 focus:border-orange-500"
                        />
                        {errors.nombre && <p className="text-red-500 text-sm mt-1">{errors.nombre.message}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700">Orden en Menú</label>
                        <input
                            {...register('orden', { valueAsNumber: true })}
                            type="number"
                            min={0}
                            className="mt-1 w-full border border-gray-300 rounded-md p-2"
                        />
                        {errors.orden && <p className="text-red-500 text-sm mt-1">{errors.orden.message}</p>}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">Descripción (opcional)</label>
                    <input
                        {...register('descripcion')}
                        type="text"
                        placeholder="Breve descripción de la sección"
                        className="mt-1 w-full border border-gray-300 rounded-md p-2"
                    />
                    {errors.descripcion && <p className="text-red-500 text-sm mt-1">{errors.descripcion.message}</p>}
                </div>

                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
                        <input
                            {...register('activa')}
                            type="checkbox"
                            className="w-4 h-4 accent-orange-500"
                        />
                        Categoría activa (visible en el menú)
                    </label>

                    <button
                        type="submit"
                        disabled={isSubmitting || guardarMutation.isPending}
                        className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap bg-orange-500 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-orange-600 disabled:bg-orange-300 rounded-md"
                    >
                        <Plus className="w-4 h-4" />
                        {editando ? 'Actualizar Categoría' : 'Crear Categoría'}
                    </button>
                </div>
            </form>

            {isLoading && <p className="text-slate-500 text-sm">Cargando categorías...</p>}
            {isError && <p className="text-red-500 text-sm">No se pudieron cargar las categorías.</p>}

            {!isLoading && !isError && categorias.length === 0 && (
                <p className="text-slate-500 text-sm italic text-center py-4">
                    Todavía no creaste categorías para tu restaurante.
                </p>
            )}

            {categorias.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {categorias.map((cat) => (
                        <div key={cat.id} className="flex items-center justify-between p-3 bg-white hover:bg-slate-50">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-400">#{cat.orden}</span>
                                    <span className="font-semibold text-slate-800">{cat.nombre}</span>
                                    <span
                                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                            cat.activa ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-600'
                                        }`}
                                    >
                                        {cat.activa ? 'Activa' : 'Inactiva'}
                                    </span>
                                </div>
                                {cat.descripcion && (
                                    <p className="text-xs text-slate-500 mt-0.5">{cat.descripcion}</p>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => iniciarEdicion(cat)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Editar categoría"
                                >
                                    <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (window.confirm(`¿Eliminar la categoría "${cat.nombre}"?`)) {
                                            eliminarMutation.mutate(cat.id);
                                        }
                                    }}
                                    disabled={eliminarMutation.isPending}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Eliminar categoría"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default GestorCategorias;
