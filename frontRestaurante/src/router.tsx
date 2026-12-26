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

export const router = createBrowserRouter([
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
  }
]);