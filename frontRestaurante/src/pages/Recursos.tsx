import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { api } from "../api/axiosConfig";
import { useAuth } from "../context/AuthContext";
import FormIngrediente from "../components/FormIngrediente";
import FormPlato from "../components/FormPlato";
import GestorCategorias from "../components/GestorCategorias";
import { extraerMensajeError } from "../utils/errorMessage";
import { obtenerTipoIngredienteUI } from "../utils/tipoIngredienteUI";
import { type Ingrediente, type RecursosResponse } from "../interfaces/ingrediente.interface";


const Recursos = () => {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [cantidades, setCantidades] = useState<Record<number, string>>({});
    const restauranteId = user?.restauranteId;

    const ingredientesQuery = useQuery<RecursosResponse>({
        queryKey: ["recursos", restauranteId],
        enabled: !!restauranteId,
        queryFn: async () => {
            const response = await api.get<RecursosResponse>("/api/rest/recursos");
            return response.data;
        },
    });

    const reponerMutation = useMutation({
        mutationFn: async ({ id, cantidad }: { id: number; cantidad: number }) => {
            await api.patch(`/api/rest/ingredientes/${id}/stock`, { cantidad });
            return id;
        },
        onSuccess: async (id) => {
            const ingrediente = ingredientesQuery.data?.ingredientes.find((item) => item.id === id);
            toast.success(`Stock de ${ingrediente?.nombre ?? "ingrediente"} actualizado`);
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["recursos", restauranteId] }),
                queryClient.invalidateQueries({ queryKey: ["ingredientes", restauranteId] }),
            ]);
        },
        onError: (error: unknown) => {
            toast.error(extraerMensajeError(error, "No se pudo reponer el stock"));
        },
    });

    const reponerStock = (event: React.FormEvent<HTMLFormElement>, ingrediente: Ingrediente) => {
        event.preventDefault();
        const cantidad = Number(cantidades[ingrediente.id] ?? "1");
        if (!Number.isSafeInteger(cantidad) || cantidad < 1) {
            toast.error("Ingresá una cantidad entera mayor a cero");
            return;
        }
        reponerMutation.mutate({ id: ingrediente.id, cantidad });
    };

    return (
        <div className="space-y-6">
            <h1 className="mb-6 text-center text-3xl font-bold md:font-semibold">Recursos</h1>
            <GestorCategorias />
            <section className="mx-auto max-w-5xl rounded-xl bg-white p-5 shadow-md">
                <h2 className="mb-4 text-2xl font-bold text-slate-800 md:font-semibold">Stock de ingredientes</h2>
                {ingredientesQuery.isLoading ? (
                    <p className="py-4 text-sm text-slate-500">Cargando ingredientes...</p>
                ) : ingredientesQuery.isError || !ingredientesQuery.data ? (
                    <p role="alert" className="py-4 text-sm text-red-600">
                        No se pudieron cargar los ingredientes.
                    </p>
                ) : ingredientesQuery.data.ingredientes.length === 0 ? (
                    <p className="py-4 text-sm text-slate-500">Todavía no hay ingredientes cargados.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] text-left">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                <tr>
                                    <th className="px-4 py-3 font-semibold">Ingrediente</th>
                                    <th className="px-4 py-3 font-semibold">Stock actual</th>
                                    <th className="px-4 py-3 font-semibold">Tipo</th>
                                    <th className="px-4 py-3 font-semibold">Reponer</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {ingredientesQuery.data.ingredientes.map((ingrediente) => {
                                    const estiloTipo = obtenerTipoIngredienteUI(ingrediente.tipo);
                                    const IconoTipo = estiloTipo.icon;
                                    const reponiendoEste =
                                        reponerMutation.isPending && reponerMutation.variables?.id === ingrediente.id;

                                    return (
                                        <tr key={ingrediente.id}>
                                            <td className="px-4 py-3 font-semibold text-slate-800">{ingrediente.nombre}</td>
                                            <td className="px-4 py-3 text-slate-700">{ingrediente.stockActual}</td>
                                            <td className="px-4 py-3">
                                                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${estiloTipo.badgeClass}`}>
                                                    <IconoTipo className="h-3.5 w-3.5" />
                                                    {ingrediente.tipo}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <form
                                                    className="flex items-center gap-2"
                                                    onSubmit={(event) => reponerStock(event, ingrediente)}
                                                >
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        step="1"
                                                        aria-label={`Cantidad a reponer de ${ingrediente.nombre}`}
                                                        value={cantidades[ingrediente.id] ?? "1"}
                                                        onChange={(event) =>
                                                            setCantidades((actuales) => ({
                                                                ...actuales,
                                                                [ingrediente.id]: event.target.value,
                                                            }))
                                                        }
                                                        className="w-20 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={reponiendoEste}
                                                        className="rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                                                    >
                                                        {reponiendoEste ? "Reponiendo..." : "Reponer"}
                                                    </button>
                                                </form>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            <FormPlato />
            <FormIngrediente />
        </div>
    );
};

export default Recursos;
