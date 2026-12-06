import { createBrowserRouter, Navigate } from 'react-router-dom';
import Platos from './pages/Platos';
import Pedidos from './pages/Pedidos';
import Login from './pages/Login';
import Register from './pages/Register';
import MainLayout from './layouts/MainLayout'; // <-- Importa tu Layout
import ProtectedRoute from './components/ProtectedRoute';
import Recursos from './pages/Recursos';
import { EditarPedido } from './pages/EditarPedido';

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
    // 🛡️ Primero protegemos TODO este grupo
    element: <ProtectedRoute />,
    children: [
      {
        // 🏠 Luego envolvemos todo en el diseño con Navbar/Sidebar
        element: <MainLayout />,
        children: [
          {
            path: '/',
            // Si el usuario entra a "/", lo mandamos a "/platos" automáticamente
            element: <Navigate to="/platos" replace />,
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