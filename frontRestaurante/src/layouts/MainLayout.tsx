import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ChefHat, Home, LogOut, Package, UtensilsCrossed } from 'lucide-react';

const MainLayout = () => {
  const {logout,user } = useAuth();
  const navigate = useNavigate();
  const handleLogout = () => {
    logout();
    navigate('/login'); // Redirigimos
    // Opcional: window.location.reload() para limpiar estados de memoria
  };
  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 overflow-hidden">
      
      {/* CONTENIDO PRINCIPAL DINÁMICO 
        Agregué p-4 (mobile) y md:p-8 (PC) para que tus pantallas tengan "aire" 
        y no queden pegadas a los bordes.
      */}
      <main className="flex-1 min-w-0 overflow-y-auto p-4 md:p-8">
        
        {/* 2. AQUÍ VA EL OUTLET. React Router inyectará las pantallas aquí adentro */}
        <Outlet />
        
      </main>

      {/* MENÚ (Sidebar en Desktop / Bottom Bar en Mobile) */}
      <aside className="order-last md:order-first w-full md:w-64 bg-slate-900 text-slate-300 shrink-0 p-2 md:p-5 border-t border-slate-800 md:border-t-0 z-50 shadow-2xl md:shadow-none">
        
        <h2 className="hidden md:block text-2xl font-bold mb-8 text-white">
          Mi Restaurante
        </h2>
        
        <nav className="flex flex-row justify-around md:flex-col md:gap-2 items-center md:items-start overflow-x-auto w-full">
          
          <Link 
            to="/" 
            className="flex flex-col md:flex-row items-center gap-1 md:gap-3 text-xs md:text-base hover:text-white hover:bg-slate-800 md:w-full md:p-3 rounded-xl transition-all"
          >
            <Home className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
            <span>Inicio</span>
          </Link>

          <Link 
            to="/platos" 
            className="flex flex-col md:flex-row items-center gap-1 md:gap-3 text-xs md:text-base hover:text-white hover:bg-slate-800 md:w-full md:p-3 rounded-xl transition-all"
          >
            <UtensilsCrossed className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
            <span>Menú</span>
          </Link>

          <Link 
            to="/pedidos" 
            className="flex flex-col md:flex-row items-center gap-1 md:gap-3 text-xs md:text-base hover:text-white hover:bg-slate-800 md:w-full md:p-3 rounded-xl transition-all"
          >
            <ChefHat className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
            <span>Cocina</span>
          </Link>

          {user?.rolPrincipal !== "ROLE_CLIENTE" && ( 
            <Link 
              to="/recursos" 
              className="flex flex-col md:flex-row items-center gap-1 md:gap-3 text-xs md:text-base hover:text-white hover:bg-slate-800 md:w-full md:p-3 rounded-xl transition-all"
            >
              <Package className="w-6 h-6 md:w-5 md:h-5 text-slate-400" />
              <span>Recursos</span>
            </Link>
          )}
          
          <button 
             onClick={handleLogout} 
            className="flex flex-col md:flex-row items-center gap-1 md:gap-3 text-xs md:text-base text-red-400 hover:text-red-300 hover:bg-red-400/10 md:w-full md:p-3 rounded-xl transition-all md:mt-4 md:mt-auto md:ml-0"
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