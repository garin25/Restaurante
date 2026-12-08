import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, Package, Plus, Search, ShoppingBag, Wallet } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../utils/errorMessage';

interface VentaDiaria {
  fecha: string;
  total: number;
  cantidadPedidos: number;
}

interface ProductoMasVendido {
  nombreProducto: string;
  cantidadVendida: number;
}

interface MetricasRestaurante {
  totalVendidoHoy: number;
  cantidadPedidosHoy: number;
  ventasUltimos7Dias: VentaDiaria[];
  topProductos: ProductoMasVendido[];
}

interface Ingrediente {
  id: number;
  nombre: string;
  tipo: string;
  stockActual: number;
  stockMinimo: number;
}

interface RecursosResponse {
  ingredientes: Ingrediente[];
}

const formatoMoneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

const formatoNumero = new Intl.NumberFormat('es-AR');

const formatoDia = (fecha: string) =>
  new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: '2-digit' })
    .format(new Date(`${fecha}T00:00:00`))
    .replace('.', '');

type SeccionDashboard = 'metricas' | 'stock';

export const DashboardAdmin = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [seccion, setSeccion] = useState<SeccionDashboard>('metricas');
  const [busqueda, setBusqueda] = useState('');
  const [cantidades, setCantidades] = useState<Record<number, string>>({});
  const restauranteId = user?.restauranteId;
  const esAdmin = user?.rolPrincipal === 'ROLE_ADMIN';

  const metricasQuery = useQuery<MetricasRestaurante>({
    queryKey: ['metricas-admin', restauranteId],
    enabled: esAdmin && !!restauranteId,
    queryFn: async () => {
      const response = await api.get('/api/rest/admin/metricas');
      return response.data;
    },
  });

  const ingredientesQuery = useQuery<Ingrediente[]>({
    queryKey: ['ingredientes', restauranteId],
    enabled: esAdmin && !!restauranteId,
    queryFn: async () => {
      const response = await api.get<RecursosResponse>('/api/rest/recursos');
      return response.data.ingredientes;
    },
  });

  const reponerMutation = useMutation({
    mutationFn: async ({ id, cantidad }: { id: number; cantidad: number }) => {
      await api.patch(`/api/rest/ingredientes/${id}/stock`, { cantidad });
      return id;
    },
    onSuccess: (id) => {
      const ingrediente = ingredientesQuery.data?.find((item) => item.id === id);
      toast.success(`Stock de ${ingrediente?.nombre ?? 'ingrediente'} actualizado`);
      queryClient.invalidateQueries({ queryKey: ['ingredientes', restauranteId] });
      queryClient.invalidateQueries({ queryKey: ['recursos', restauranteId] });
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo reponer el stock'));
    },
  });

  if (!esAdmin) return <Navigate to="/pedidos" replace />;

  const metricas = metricasQuery.data;
  const ticketPromedio = metricas && metricas.cantidadPedidosHoy > 0
    ? metricas.totalVendidoHoy / metricas.cantidadPedidosHoy
    : 0;
  const ingredientesFiltrados = (ingredientesQuery.data ?? []).filter((ingrediente) =>
    ingrediente.nombre.toLocaleLowerCase('es').includes(busqueda.trim().toLocaleLowerCase('es')),
  );

  const reponerStock = (event: React.FormEvent<HTMLFormElement>, ingrediente: Ingrediente) => {
    event.preventDefault();
    const cantidad = Number(cantidades[ingrediente.id] ?? '1');
    if (!Number.isSafeInteger(cantidad) || cantidad < 1) {
      toast.error('Ingresá una cantidad entera mayor a cero');
      return;
    }
    reponerMutation.mutate({ id: ingrediente.id, cantidad });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-600">Administración</p>
        <h1 className="text-3xl font-bold text-slate-900">Panel del restaurante</h1>
        <p className="text-slate-500">Revisá el rendimiento y mantené el inventario al día.</p>
      </header>

      <div className="flex gap-2 border-b border-slate-200" role="tablist" aria-label="Secciones del dashboard">
        <button
          type="button"
          role="tab"
          aria-selected={seccion === 'metricas'}
          onClick={() => setSeccion('metricas')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            seccion === 'metricas'
              ? 'border-orange-500 text-orange-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Métricas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={seccion === 'stock'}
          onClick={() => setSeccion('stock')}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
            seccion === 'stock'
              ? 'border-orange-500 text-orange-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="h-4 w-4" />
          Control de stock
        </button>
      </div>

      {seccion === 'metricas' ? (
        <section role="tabpanel" aria-label="Métricas">
          {metricasQuery.isLoading ? (
            <p className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">Cargando métricas...</p>
          ) : metricasQuery.isError ? (
            <p className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
              No se pudieron cargar las métricas. Actualizá la página para volver a intentar.
            </p>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Ventas de hoy</p>
                    <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><Wallet className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-4 text-3xl font-bold text-slate-900">{formatoMoneda.format(metricas?.totalVendidoHoy ?? 0)}</p>
                  <p className="mt-1 text-sm text-slate-500">Total vendido en el día</p>
                </article>
                <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Pedidos de hoy</p>
                    <span className="rounded-xl bg-blue-50 p-2 text-blue-700"><ShoppingBag className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-4 text-3xl font-bold text-slate-900">{formatoNumero.format(metricas?.cantidadPedidosHoy ?? 0)}</p>
                  <p className="mt-1 text-sm text-slate-500">Pedidos no cancelados</p>
                </article>
                <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:col-span-2 xl:col-span-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Ticket promedio del día</p>
                    <span className="rounded-xl bg-orange-50 p-2 text-orange-700"><BarChart3 className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-4 text-3xl font-bold text-slate-900">{formatoMoneda.format(ticketPromedio)}</p>
                  <p className="mt-1 text-sm text-slate-500">Ventas de hoy ÷ pedidos de hoy</p>
                </article>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900">Ventas de los últimos 7 días</h2>
                    <p className="text-sm text-slate-500">Evolución diaria de las ventas</p>
                  </div>
                  {(metricas?.ventasUltimos7Dias.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <AreaChart data={metricas?.ventasUltimos7Dias}>
                        <defs>
                          <linearGradient id="rellenoVentas" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
                        <XAxis dataKey="fecha" tickFormatter={formatoDia} tickLine={false} axisLine={false} />
                        <YAxis
                          tickFormatter={(value: number) => formatoMoneda.format(value)}
                          tickLine={false}
                          axisLine={false}
                          width={82}
                        />
                        <Tooltip
                          labelFormatter={(label) => formatoDia(String(label))}
                          formatter={(value) => [formatoMoneda.format(Number(value)), 'Ventas']}
                        />
                        <Area
                          type="monotone"
                          dataKey="total"
                          name="Ventas"
                          stroke="#f97316"
                          strokeWidth={3}
                          fill="url(#rellenoVentas)"
                          activeDot={{ r: 5 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : <p className="py-16 text-center text-sm text-slate-500">Todavía no hay ventas para mostrar.</p>}
                </article>

                <article className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900">Top 5 productos más vendidos</h2>
                    <p className="text-sm text-slate-500">Unidades vendidas históricamente</p>
                  </div>
                  {(metricas?.topProductos.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={metricas?.topProductos} layout="vertical" margin={{ left: 8, right: 12 }}>
                        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                        <YAxis
                          type="category"
                          dataKey="nombreProducto"
                          width={120}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fontSize: 12 }}
                        />
                        <Tooltip formatter={(value) => [formatoNumero.format(Number(value)), 'Unidades']} />
                        <Bar dataKey="cantidadVendida" name="Unidades" fill="#f97316" radius={[0, 6, 6, 0]} maxBarSize={28} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <p className="py-16 text-center text-sm text-slate-500">Todavía no hay productos vendidos.</p>}
                </article>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section role="tabpanel" aria-label="Control de stock" className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Inventario de ingredientes</h2>
              <p className="mt-1 text-sm text-slate-500">Los ingredientes bajo el mínimo configurado necesitan reposición.</p>
            </div>
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Buscar ingrediente</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar ingrediente..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </label>
          </div>

          {ingredientesQuery.isLoading ? (
            <p className="rounded-xl bg-white p-8 text-center text-slate-500 shadow-sm">Cargando ingredientes...</p>
          ) : ingredientesQuery.isError ? (
            <p className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
              No se pudieron cargar los ingredientes. Actualizá la página para volver a intentar.
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {ingredientesFiltrados.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  {busqueda ? 'No hay ingredientes que coincidan con la búsqueda.' : 'Todavía no hay ingredientes cargados.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Ingrediente</th>
                        <th className="px-5 py-4 font-semibold">Stock actual</th>
                        <th className="px-5 py-4 font-semibold">Referencia</th>
                        <th className="px-5 py-4 font-semibold">Reposición rápida</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ingredientesFiltrados.map((ingrediente) => {
                        const stockBajo = ingrediente.stockActual <= ingrediente.stockMinimo;
                        return (
                          <tr key={ingrediente.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <span className="rounded-lg bg-slate-100 p-2 text-slate-600"><Package className="h-4 w-4" /></span>
                                <span className="font-semibold text-slate-900">{ingrediente.nombre}</span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold ${stockBajo ? 'text-amber-700' : 'text-slate-800'}`}>
                                  {formatoNumero.format(ingrediente.stockActual)}
                                </span>
                                {stockBajo && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    Stock bajo
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                {ingrediente.tipo}
                              </span>
                              <p className="mt-1 text-xs text-slate-500">Mínimo: {formatoNumero.format(ingrediente.stockMinimo)}</p>
                            </td>
                            <td className="px-5 py-4">
                              <form
                                className="flex items-center gap-2"
                                onSubmit={(event) => reponerStock(event, ingrediente)}
                              >
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  aria-label={`Cantidad a reponer de ${ingrediente.nombre}`}
                                  value={cantidades[ingrediente.id] ?? '1'}
                                  onChange={(event) =>
                                    setCantidades((actuales) => ({ ...actuales, [ingrediente.id]: event.target.value }))
                                  }
                                  className="w-20 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                                />
                                <button
                                  type="submit"
                                  disabled={reponerMutation.isPending}
                                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Plus className="h-4 w-4" />
                                  {reponerMutation.isPending ? 'Reponiendo...' : 'Reponer'}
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
            </div>
          )}
        </section>
      )}
    </div>
  );
};
