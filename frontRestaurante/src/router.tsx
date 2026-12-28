import { createBrowserRouter, Navigate } from 'react-router-dom';
import Platos from './pages/Platos';
import Pedidos from './pages/Pedidos';
import Login from './pages/Login';
import Register from './pages/Register';
import CartaQR from './pages/CartaQR';
import MainLayout from './layouts/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Recursos from './pages/Recursos';
import { EditarPedido } from './pages/EditarPedido';
import { DashboardAdmin } from './pages/DashboardAdmin';
import { useAuth } from './context/AuthContext';

const InicioSegunRol = () => {
  const { user } = useAuth();
  if (user?.rolPrincipal === 'ROLE_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/pedidos" replace />;
};

const ErrorRuta = () => (
  <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
    <section role="alert" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">No pudimos cargar esta página</h1>
      <p className="mt-2 text-sm text-slate-600">
        Ocurrió un problema inesperado. Recargá para volver a intentarlo.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-6 min-h-11 rounded-xl bg-slate-900 px-5 font-semibold text-white transition hover:bg-slate-800"
      >
        Recargar página
      </button>
    </section>
  </main>
);

export const router = createBrowserRouter([
  {
    errorElement: <ErrorRuta />,
    children: [
      {
        path: '/login',
        element: <Login />,
      },
      {
        path: '/register',
        element: <Register />,
      },
      {
        path: '/carta/:restauranteId/solo-lectura',
        element: <CartaQR modoSoloLectura />,
      },
      {
        path: '/carta/:restauranteId',
        element: <CartaQR />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <MainLayout />,
            children: [
              {
                path: '/',
                element: <InicioSegunRol />,
              },
              {
                path: 'dashboard',
                element: <DashboardAdmin />,
              },
              {
                path: 'admin',
                element: <DashboardAdmin />,
              },
              {
                path: 'platos',
                element: <Platos />,
              },
              {
                path: 'pedidos',
                element: <Pedidos />,
              },
              {
                path: 'recursos',
                element: <Recursos />,
              },
              {
                path: 'pedido/:id',
                element: <EditarPedido />,
              }
            ],
          },
        ],
      },
      {
        path: '*',
        element: <Navigate to="/login" replace />,
      },
    ],
  }
]);