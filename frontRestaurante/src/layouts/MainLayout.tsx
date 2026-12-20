import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ChefHat, Copy, Home, LogOut, Menu, Package, UtensilsCrossed, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/axiosConfig';
import { consultaPedidos, consultaPlatos } from '../api/consultas';

interface MiRestauranteInfo {
  id: number;
  nombre: string;
  slug: string;
  codigoInvitacion: string;
}

interface NombreRestauranteInfo {
  nombre: string;
}

const MainLayout = () => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);

  const { data: miRestaurante } = useQuery<MiRestauranteInfo>({
    queryKey: ['mi-restaurante', user?.restauranteId],
    enabled: user?.rolPrincipal === 'ROLE_ADMIN' && !!user?.restauranteId,
    queryFn: async () => {
      const response = await api.get('/api/rest/mi-restaurante');
      return response.data;
    },
  });

  const { data: nombreRestaurante } = useQuery<NombreRestauranteInfo>({
    queryKey: ['nombre-restaurante', user?.restauranteId],
    enabled: !!user?.restauranteId && user?.rolPrincipal !== 'ROLE_ADMIN',
    queryFn: async () => {
      const response = await api.get('/api/rest/mi-restaurante/nombre');
      return response.data;
    },
  });
  const tituloRestaurante = miRestaurante?.nombre ?? nombreRestaurante?.nombre ?? 'Mi Restaurante';

  const handleLogout = () => {
    setMenuMovilAbierto(false);
    logout();
    navigate('/login');
  };

  const cerrarMenuMovil = () => setMenuMovilAbierto(false);

  const handleCopiarCodigo = async () => {
    if (!miRestaurante?.codigoInvitacion) return;
    try {
      await navigator.clipboard.writeText(miRestaurante.codigoInvitacion);
      toast.success('Código de invitación copiado');
    } catch {
      toast.error('No se pudo copiar el código');
    }
  };

  const precargarPlatos = () => {
    if (!user?.restauranteId) return;
    void queryClient.prefetchQuery(
      consultaPlatos(user.restauranteId, '/api/rest/platos')
    );
  };

  const precargarPedidos = () => {
    if (!user?.restauranteId) return;
    void queryClient.prefetchInfiniteQuery(consultaPedidos(user.restauranteId));
  };

  return (
    <div className="flex h-screen flex-col overflow-x-clip bg-slate-50 md:flex-row">
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm md:hidden">
        <div className="min-w-0">
          <p className="truncate text-base font-extrabold text-slate-900">{tituloRestaurante}</p>
        </div>
        <button
          type="button"
          aria-label={menuMovilAbierto ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuMovilAbierto}
          aria-controls="navegacion-movil"
          onClick={() => setMenuMovilAbierto((abierto) => !abierto)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100"
        >
          {menuMovilAbierto ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        {menuMovilAbierto && (
          <nav
            id="navegacion-movil"
            aria-label="Navegación principal"
            className="absolute inset-x-0 top-full border-b border-slate-200 bg-white p-3 shadow-lg"
          >
            <div className="mx-auto flex max-w-xl flex-col gap-1">
              {user?.rolPrincipal === 'ROLE_ADMIN' && (
                <Link
                  to="/dashboard"
                  onClick={cerrarMenuMovil}
                  className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Home className="h-5 w-5" /> Dashboard
                </Link>
              )}
              <Link
                to="/platos"
                onMouseEnter={precargarPlatos}
                onClick={cerrarMenuMovil}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <UtensilsCrossed className="h-5 w-5" /> Menú
              </Link>
              <Link
                to="/pedidos"
                onMouseEnter={precargarPedidos}
                onClick={cerrarMenuMovil}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ChefHat className="h-5 w-5" /> Comandas
              </Link>
              {(user?.rolPrincipal === 'ROLE_ADMIN' || user?.rolPrincipal === 'ROLE_GERENTE') && (
                <Link
                  to="/recursos"
                  onClick={cerrarMenuMovil}
                  className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Package className="h-5 w-5" /> Recursos
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-left font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-5 w-5" /> Salir
              </button>
              {user?.rolPrincipal === 'ROLE_ADMIN' && miRestaurante?.codigoInvitacion && (
                <div className="mt-1 flex items-center justify-between gap-3 border-t border-slate-200 px-3 pt-3 text-sm">
                  <span className="text-slate-500">
                    Código equipo: <code className="font-bold text-slate-800">{miRestaurante.codigoInvitacion}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopiarCodigo()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                    aria-label="Copiar código de invitación"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 pt-0 md:mt-0 md:px-8 md:pb-8 md:pt-0">
        {user?.rolPrincipal === 'ROLE_ADMIN' && miRestaurante?.codigoInvitacion && (
          <header className="mb-5 hidden flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 pt-2 md:flex">
            <span className="text-sm font-semibold text-slate-600">
              {miRestaurante.nombre}
            </span>
            <div className="inline-flex items-center gap-2 bg-slate-100 border border-slate-200 rounded-full px-3 py-1 text-xs text-slate-700">
              <span className="text-slate-500">Código equipo:</span>
              <code className="font-mono font-bold text-slate-900 tracking-wider">
                {miRestaurante.codigoInvitacion}
              </code>
              <button
                type="button"
                onClick={handleCopiarCodigo}
                className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors"
                title="Copiar código de invitación"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>
        )}

        <div className="pt-5 md:pt-0">
          <Outlet />
        </div>
      </main>

      <aside className="hidden shrink-0 border-r border-slate-800 bg-slate-900 p-5 text-slate-300 shadow-2xl md:order-first md:block md:w-64 md:shadow-none">
        <h2 className="hidden md:block text-2xl font-bold md:font-semibold mb-8 text-white">
          Mi Restaurante
        </h2>

        <nav aria-label="Navegación principal" className="flex w-full flex-col items-start gap-2">
          {user?.rolPrincipal === 'ROLE_ADMIN' && (
            <Link
              to="/dashboard"
              className="flex w-full items-center gap-3 rounded-xl p-3 text-base transition-all hover:bg-slate-800 hover:text-white"
            >
              <Home className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
              <span>Dashboard</span>
            </Link>
          )}
          <Link
            to="/platos"
            onMouseEnter={precargarPlatos}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-base transition-all hover:bg-slate-800 hover:text-white"
          >
            <UtensilsCrossed className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
            <span>Menú</span>
          </Link>

          <Link
            to="/pedidos"
            onMouseEnter={precargarPedidos}
            className="flex min-w-[4rem] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] transition-all hover:bg-slate-800 hover:text-white md:w-full md:flex-row md:gap-3 md:p-3 md:text-base"
          >
            <ChefHat className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
            <span>Comandas</span>
          </Link>

          {(user?.rolPrincipal === 'ROLE_ADMIN' || user?.rolPrincipal === 'ROLE_GERENTE') && (
            <Link
              to="/recursos"
              className="flex w-full items-center gap-3 rounded-xl p-3 text-base transition-all hover:bg-slate-800 hover:text-white"
            >
              <Package className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
              <span>Recursos</span>
            </Link>
          )}

          <button
            onClick={handleLogout}
            className="mt-4 flex w-full items-center gap-3 rounded-xl p-3 text-base text-red-400 transition-all hover:bg-red-400/10 hover:text-red-300"
          >
            <LogOut className="w-6 h-6 md:w-5 md:h-5" />
            <span>Salir</span>
          </button>
        </nav>
      </aside>
    </div>
  );
};

export default MainLayout;