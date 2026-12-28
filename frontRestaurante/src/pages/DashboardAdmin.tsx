import { useEffect, useRef, useState } from 'react';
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
import { AlertTriangle, BarChart3, Package, Palette, Plus, Search, ShoppingBag, Wallet } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../utils/errorMessage';
import { obtenerTipoIngredienteUI } from '../utils/tipoIngredienteUI';
import type { Ingrediente } from '../interfaces/ingrediente.interface';
import {
  actualizarPersonalizacionRequest,
  actualizarModoPagoRequest,
  conectarMercadoPagoRequest,
  consultaIngredientes,
  consultaEstadoMercadoPago,
  consultaMetricasAdmin,
  consultaMiRestaurante,
  desconectarMercadoPagoRequest,
  subirImagenRequest,
} from '../api/consultas';
import type { PersonalizacionRestaurante } from '../interfaces/restaurante.interface';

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

type SeccionDashboard = 'metricas' | 'stock' | 'personalizacion';

const COLOR_PRIMARIO_PREDETERMINADO = '#f97316';
const COLOR_SECUNDARIO_PREDETERMINADO = '#0f172a';
const TIPOS_INGREDIENTE = [
  { valor: 'CARNE', etiqueta: 'Carne' },
  { valor: 'PANIFICADO', etiqueta: 'Panificado' },
  { valor: 'LACTEO', etiqueta: 'Lácteo' },
  { valor: 'VERDURA', etiqueta: 'Verdura' },
  { valor: 'BEBIDA', etiqueta: 'Bebida' },
  { valor: 'CONDIMENTO', etiqueta: 'Condimento' },
  { valor: 'OTRO', etiqueta: 'Otro' },
];

const familiaTipografica = (tipografia: string | null) => {
  switch (tipografia) {
    case 'Poppins':
      return '"Poppins", sans-serif';
    case 'Playfair Display':
      return '"Playfair Display", serif';
    default:
      return '"Inter", sans-serif';
  }
};

export const DashboardAdmin = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [seccion, setSeccion] = useState<SeccionDashboard>('metricas');
  const [busqueda, setBusqueda] = useState('');
  const [tipoIngrediente, setTipoIngrediente] = useState('');
  const [cantidades, setCantidades] = useState<Record<number, string>>({});
  const [personalizacionEditada, setPersonalizacionEditada] = useState<PersonalizacionRestaurante | null>(null);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const resultadoMercadoPago = searchParams.get('mp');
  const avisoMercadoPagoMostrado = useRef<string | null>(null);
  const restauranteId = user?.restauranteId;
  const esAdmin = user?.rolPrincipal === 'ROLE_ADMIN';

  const metricasQuery = useQuery(consultaMetricasAdmin(restauranteId, esAdmin));
  const ingredientesQuery = useQuery(
    consultaIngredientes(restauranteId, esAdmin, tipoIngrediente || undefined, busqueda)
  );
  const restauranteQuery = useQuery(consultaMiRestaurante(restauranteId, esAdmin));
  const mercadoPagoQuery = useQuery(consultaEstadoMercadoPago(restauranteId, esAdmin));

  useEffect(() => {
    if (resultadoMercadoPago !== 'ok' && resultadoMercadoPago !== 'error') return;
    if (resultadoMercadoPago === 'ok' && (!restauranteId || mercadoPagoQuery.isLoading)) return;

    if (avisoMercadoPagoMostrado.current !== resultadoMercadoPago) {
      if (resultadoMercadoPago === 'ok' && mercadoPagoQuery.data?.conectado) {
        toast.success('Mercado Pago conectado correctamente');
      } else if (resultadoMercadoPago === 'ok') {
        toast.error(
          mercadoPagoQuery.data?.error
            ?? 'No se pudo verificar la conexión con Mercado Pago'
        );
      } else {
        toast.error('No se pudo conectar Mercado Pago');
      }
      avisoMercadoPagoMostrado.current = resultadoMercadoPago;
    }

    setSearchParams((params) => {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('mp');
      return nextParams;
    }, { replace: true });
  }, [
    resultadoMercadoPago,
    setSearchParams,
    restauranteId,
    mercadoPagoQuery.data,
    mercadoPagoQuery.isLoading,
  ]);

  const personalizacion: PersonalizacionRestaurante = personalizacionEditada ?? {
    logoUrl: restauranteQuery.data?.logoUrl ?? null,
    colorPrimario: restauranteQuery.data?.colorPrimario ?? null,
    colorSecundario: restauranteQuery.data?.colorSecundario ?? null,
    tipografia: restauranteQuery.data?.tipografia ?? null,
  };

  const personalizacionMutation = useMutation({
    mutationFn: actualizarPersonalizacionRequest,
    onSuccess: () => {
      toast.success('Personalización actualizada');
      queryClient.invalidateQueries({ queryKey: ['mi-restaurante', restauranteId] });
      queryClient.invalidateQueries({ queryKey: ['carta-publica', String(restauranteId)] });
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo actualizar la personalización'));
    },
  });

  const modoPagoMutation = useMutation({
    mutationFn: actualizarModoPagoRequest,
    onSuccess: (restauranteActualizado) => {
      queryClient.setQueryData(['mi-restaurante', restauranteId], restauranteActualizado);
      toast.success('Modo de pago actualizado');
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo actualizar el modo de pago'));
    },
  });

  const reponerMutation = useMutation({
    mutationFn: async ({ id, cantidad }: { id: number; cantidad: number }) => {
      await api.patch(`/api/rest/ingredientes/${id}/stock`, { cantidad });
      return id;
    },
    onSuccess: (id) => {
      const ingrediente = ingredientesQuery.data?.ingredientes.find((item) => item.id === id);
      toast.success(`Stock de ${ingrediente?.nombre ?? 'ingrediente'} actualizado`);
      queryClient.invalidateQueries({ queryKey: ['ingredientes', restauranteId] });
      queryClient.invalidateQueries({ queryKey: ['recursos', restauranteId] });
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo reponer el stock'));
    },
  });

  const conectarMercadoPagoMutation = useMutation({
    mutationFn: async () => {
      const url = await conectarMercadoPagoRequest();
      if (!url) throw new Error('El backend no devolvió la URL de autorización.');
      return url;
    },
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo iniciar la conexión con Mercado Pago'));
    },
  });

  const desconectarMercadoPagoMutation = useMutation({
    mutationFn: desconectarMercadoPagoRequest,
    onSuccess: () => {
      queryClient.setQueryData(['mercadopago-estado', restauranteId], {
        conectado: false,
        userId: null,
      });
      toast.success('Mercado Pago desconectado');
    },
    onError: (error: unknown) => {
      toast.error(extraerMensajeError(error, 'No se pudo desconectar Mercado Pago'));
    },
  });

  if (!esAdmin) return <Navigate to="/pedidos" replace />;

  const metricas = metricasQuery.data;
  const ticketPromedio = metricas && metricas.cantidadPedidosHoy > 0
    ? metricas.totalVendidoHoy / metricas.cantidadPedidosHoy
    : 0;
  const ingredientesFiltrados = ingredientesQuery.data?.ingredientes ?? [];

  const reponerStock = (event: React.FormEvent<HTMLFormElement>, ingrediente: Ingrediente) => {
    event.preventDefault();
    const cantidad = Number(cantidades[ingrediente.id] ?? '1');
    if (!Number.isSafeInteger(cantidad) || cantidad < 1) {
      toast.error('Ingresá una cantidad entera mayor a cero');
      return;
    }
    reponerMutation.mutate({ id: ingrediente.id, cantidad });
  };

  const guardarPersonalizacion = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    personalizacionMutation.mutate({
      ...personalizacion,
      logoUrl: personalizacion.logoUrl?.trim() || null,
      colorPrimario: personalizacion.colorPrimario || null,
      colorSecundario: personalizacion.colorSecundario || null,
      tipografia: personalizacion.tipografia || null,
    });
  };

  const handleSubirLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = event.currentTarget.files?.[0];
    if (!archivo) return;
    const inputArchivo = event.currentTarget;

    setSubiendoLogo(true);
    try {
      const logoUrl = await subirImagenRequest(archivo);
      actualizarCampoPersonalizacion('logoUrl', logoUrl);
      toast.success('Logo subido correctamente');
    } catch (error: unknown) {
      toast.error(extraerMensajeError(error, 'No se pudo subir el logo'));
    } finally {
      setSubiendoLogo(false);
      inputArchivo.value = '';
    }
  };

  const actualizarCampoPersonalizacion = <K extends keyof PersonalizacionRestaurante>(
    campo: K,
    valor: PersonalizacionRestaurante[K],
  ) => {
    setPersonalizacionEditada((actual) => ({ ...personalizacion, ...actual, [campo]: valor }));
  };

  const colorPrimarioVista = personalizacion.colorPrimario ?? COLOR_PRIMARIO_PREDETERMINADO;
  const colorSecundarioVista = personalizacion.colorSecundario ?? COLOR_SECUNDARIO_PREDETERMINADO;

  return (
    <div className="mx-auto min-w-0 max-w-7xl space-y-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-600">Administración</p>
        <h1 className="text-3xl font-bold text-slate-900 md:font-semibold">Panel del restaurante</h1>
        <p className="text-slate-500">Revisá el rendimiento y mantené el inventario al día.</p>
      </header>

      <section
        aria-labelledby="mercadopago-title"
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h2 id="mercadopago-title" className="font-bold text-slate-900">Mercado Pago</h2>
            <p className="text-sm text-slate-500">Conectá la cuenta que recibirá los pagos.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {mercadoPagoQuery.isLoading ? (
            <span role="status" className="text-sm text-slate-500">Consultando estado...</span>
          ) : mercadoPagoQuery.isError ? (
            <>
              <span role="alert" className="text-sm text-red-700">No se pudo consultar el estado.</span>
              <button
                type="button"
                onClick={() => void mercadoPagoQuery.refetch()}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Reintentar
              </button>
            </>
          ) : mercadoPagoQuery.data?.conectado ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Conectado
              </span>
              <button
                type="button"
                disabled={desconectarMercadoPagoMutation.isPending}
                onClick={() => desconectarMercadoPagoMutation.mutate()}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {desconectarMercadoPagoMutation.isPending ? 'Desconectando...' : 'Desconectar'}
              </button>
            </>
          ) : (
            <>
              {mercadoPagoQuery.data?.error && (
                <span role="alert" className="text-sm text-amber-800">
                  {mercadoPagoQuery.data.error}
                </span>
              )}
              <button
                type="button"
                disabled={conectarMercadoPagoMutation.isPending}
                onClick={() => conectarMercadoPagoMutation.mutate()}
                className="rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {conectarMercadoPagoMutation.isPending ? 'Conectando...' : 'Conectar Mercado Pago'}
              </button>
            </>
          )}
        </div>
      </section>

      <section
        aria-labelledby="modo-pago-title"
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h2 id="modo-pago-title" className="font-bold text-slate-900">Modo de cobro</h2>
          <p className="text-sm text-slate-500">
            {restauranteQuery.data?.pagoAlPedir
              ? 'Cada pedido se paga por separado al realizarlo.'
              : 'La mesa paga una sola cuenta consolidada al pedirla.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={restauranteQuery.data?.pagoAlPedir ?? false}
          aria-label="Cobrar cada pedido al realizarlo"
          disabled={restauranteQuery.isLoading || modoPagoMutation.isPending}
          onClick={() => modoPagoMutation.mutate(!(restauranteQuery.data?.pagoAlPedir ?? false))}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            restauranteQuery.data?.pagoAlPedir ? 'bg-orange-600' : 'bg-slate-300'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              restauranteQuery.data?.pagoAlPedir ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </section>

      <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Secciones del dashboard">
        <button
          type="button"
          role="tab"
          aria-selected={seccion === 'metricas'}
          onClick={() => setSeccion('metricas')}
          className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${seccion === 'metricas'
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
          className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${seccion === 'stock'
            ? 'border-orange-500 text-orange-700'
            : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Package className="h-4 w-4" />
          Control de stock
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={seccion === 'personalizacion'}
          onClick={() => setSeccion('personalizacion')}
          className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${seccion === 'personalizacion'
            ? 'border-orange-500 text-orange-700'
            : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          <Palette className="h-4 w-4" />
          Personalización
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

              <div className="grid min-w-0 gap-6 xl:grid-cols-2">
                <article className="min-w-0 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900 md:font-semibold">Ventas de los últimos 7 días</h2>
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

                <article className="min-w-0 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <div className="mb-5">
                    <h2 className="text-lg font-bold text-slate-900 md:font-semibold">Top 5 productos más vendidos</h2>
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
      ) : seccion === 'stock' ? (
        <section role="tabpanel" aria-label="Control de stock" className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-bold text-slate-900 md:font-semibold">Inventario de ingredientes</h2>
              <p className="mt-1 text-sm text-slate-500">Los ingredientes bajo el mínimo configurado necesitan reposición.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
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
              <label>
                <span className="sr-only">Filtrar por tipo de ingrediente</span>
                <select
                  value={tipoIngrediente}
                  onChange={(event) => setTipoIngrediente(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-orange-400 focus:ring-2 focus:ring-orange-100 sm:w-48"
                >
                  <option value="">Todos</option>
                  {TIPOS_INGREDIENTE.map(({ valor, etiqueta }) => (
                    <option key={valor} value={valor}>{etiqueta}</option>
                  ))}
                </select>
              </label>
            </div>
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
                  {busqueda || tipoIngrediente
                    ? 'No hay ingredientes que coincidan con los filtros.'
                    : 'Todavía no hay ingredientes cargados.'}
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
                        const estiloTipo = obtenerTipoIngredienteUI(ingrediente.tipo);
                        const IconoTipo = estiloTipo.icon;
                        const reponiendoEste =
                          reponerMutation.isPending && reponerMutation.variables?.id === ingrediente.id;
                        return (
                          <tr key={ingrediente.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <span className={`rounded-lg p-2 ${estiloTipo.iconClass}`}><IconoTipo className="h-4 w-4" /></span>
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
                              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${estiloTipo.badgeClass}`}>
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
                                  disabled={reponiendoEste}
                                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-orange-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <Plus className="h-4 w-4" />
                                  {reponiendoEste ? 'Reponiendo...' : 'Reponer'}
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
      ) : (
        <section role="tabpanel" aria-label="Personalización de la carta" className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={guardarPersonalizacion} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-xl font-bold text-slate-900 md:font-semibold">Identidad de la carta</h2>
              <p className="mt-1 text-sm text-slate-500">Personalizá cómo se ve la carta QR de tu restaurante.</p>
            </div>

            {restauranteQuery.isLoading ? (
              <p className="text-sm text-slate-500">Cargando personalización...</p>
            ) : restauranteQuery.isError ? (
              <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                No se pudo cargar la personalización. Actualizá la página para volver a intentar.
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  <label htmlFor="logo-restaurante" className="block text-sm font-semibold text-slate-700">
                    Logo del restaurante
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      id="logo-restaurante"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleSubirLogo}
                      disabled={subiendoLogo}
                      className="min-w-0 flex-1 text-sm text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => actualizarCampoPersonalizacion('logoUrl', null)}
                      disabled={!personalizacion.logoUrl || subiendoLogo}
                      className="self-start rounded-lg px-2.5 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
                    >
                      Quitar logo
                    </button>
                  </div>
                  {subiendoLogo && <p className="text-xs text-slate-500">Subiendo logo...</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <span className="text-sm font-semibold text-slate-700">Color primario</span>
                    <input
                      type="color"
                      aria-label="Color primario"
                      value={colorPrimarioVista}
                      onChange={(event) => actualizarCampoPersonalizacion('colorPrimario', event.target.value)}
                      className="h-10 w-14 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <span className="text-sm font-semibold text-slate-700">Color secundario</span>
                    <input
                      type="color"
                      aria-label="Color secundario"
                      value={colorSecundarioVista}
                      onChange={(event) => actualizarCampoPersonalizacion('colorSecundario', event.target.value)}
                      className="h-10 w-14 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-slate-700">Tipografía</span>
                  <select
                    value={personalizacion.tipografia ?? ''}
                    onChange={(event) => actualizarCampoPersonalizacion('tipografia', event.target.value || null)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
                  >
                    <option value="">Predeterminada / Inter</option>
                    <option value="Inter">Moderna / Inter</option>
                    <option value="Poppins">Redondeada / Poppins</option>
                    <option value="Playfair Display">Clásica / Playfair Display</option>
                  </select>
                </label>

                <button
                  type="submit"
                  disabled={personalizacionMutation.isPending}
                  className="w-full rounded-xl px-4 py-3 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{ backgroundColor: colorPrimarioVista }}
                >
                  {personalizacionMutation.isPending ? 'Guardando...' : 'Guardar personalización'}
                </button>
              </>
            )}
          </form>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 md:font-semibold">Vista previa</h2>
            <div
              className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm"
              style={{ fontFamily: familiaTipografica(personalizacion.tipografia) }}
            >
              <header
                className="flex min-h-20 items-center gap-3 px-5 py-4 text-white"
                style={{ backgroundColor: colorSecundarioVista }}
              >
                {personalizacion.logoUrl ? (
                  <img src={personalizacion.logoUrl} alt="" className="h-11 w-11 rounded-full bg-white object-contain p-1" />
                ) : null}
                <span className="text-lg font-bold">{restauranteQuery.data?.nombre ?? 'Mi Restaurante'}</span>
              </header>
              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm">
                  <span className="font-semibold text-slate-800">Plato del día</span>
                  <span className="font-bold" style={{ color: colorPrimarioVista }}>$4.500</span>
                </div>
                <div className="flex gap-2">
                  <span
                    className="rounded-full px-4 py-2 text-sm font-semibold text-white"
                    style={{ backgroundColor: colorSecundarioVista }}
                  >
                    Todas
                  </span>
                  <button
                    type="button"
                    className="rounded-xl px-4 py-2 text-sm font-bold text-white"
                    style={{ backgroundColor: colorPrimarioVista }}
                  >
                    + Agregar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

    </div>
  );
};
