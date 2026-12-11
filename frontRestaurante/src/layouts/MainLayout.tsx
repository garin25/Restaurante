import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { ChefHat, Copy, Home, LogOut, Package, UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/axiosConfig';
import { consultaPedidos, consultaPlatos } from '../api/consultas';

interface MiRestauranteInfo {
  id: number;
  nombre: string;
  slug: string;
  codigoInvitacion: string;
}

const MainLayout = () => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: miRestaurante } = useQuery<MiRestauranteInfo>({
    queryKey: ['mi-restaurante', user?.restauranteId],
    enabled: user?.rolPrincipal === 'ROLE_ADMIN' && !!user?.restauranteId,
    queryFn: async () => {
      const response = await api.get('/api/rest/mi-restaurante');
      return response.data;
    },
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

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
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 overflow-hidden">
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 md:p-8">
        {user?.rolPrincipal === 'ROLE_ADMIN' && miRestaurante?.codigoInvitacion && (
          <header className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-3 border-b border-slate-200">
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

        <Outlet />
      </main>

      <aside className="order-last z-50 w-full shrink-0 border-t border-slate-800 bg-slate-900 p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-slate-300 shadow-2xl md:order-first md:w-64 md:border-t-0 md:p-5 md:shadow-none">
        <h2 className="hidden md:block text-2xl font-bold mb-8 text-white">
          Mi Restaurante
        </h2>

        <nav aria-label="Navegación principal" className="flex w-full flex-row items-center justify-around overflow-x-auto md:flex-col md:items-start md:gap-2">
          {user?.rolPrincipal === 'ROLE_ADMIN' && (
            <Link
              to="/dashboard"
              className="flex min-w-[4rem] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] transition-all hover:bg-slate-800 hover:text-white md:w-full md:flex-row md:gap-3 md:p-3 md:text-base"
            >
              <Home className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
              <span>Dashboard</span>
            </Link>
          )}
          <Link
            to="/platos"
            onMouseEnter={precargarPlatos}
            className="flex min-w-[4rem] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] transition-all hover:bg-slate-800 hover:text-white md:w-full md:flex-row md:gap-3 md:p-3 md:text-base"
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
            <span>Cocina</span>
          </Link>

          {(user?.rolPrincipal === 'ROLE_ADMIN' || user?.rolPrincipal === 'ROLE_GERENTE') && (
            <Link
              to="/recursos"
              className="flex min-w-[4rem] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] transition-all hover:bg-slate-800 hover:text-white md:w-full md:flex-row md:gap-3 md:p-3 md:text-base"
            >
              <Package className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
              <span>Recursos</span>
            </Link>
          )}

          <button
            onClick={handleLogout}
            className="flex min-w-[4rem] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[11px] text-red-400 transition-all hover:bg-red-400/10 hover:text-red-300 md:mt-4 md:w-full md:flex-row md:gap-3 md:p-3 md:text-base"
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
