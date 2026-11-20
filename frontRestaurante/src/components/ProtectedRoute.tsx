import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = () => {
    const { user } = useAuth();

    // Si el usuario no está en el contexto (no hay sesión), 
    // lo mandamos al login.
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Si el usuario existe, el Outlet renderiza lo que esté dentro de la ruta
    return <Outlet />;
};

export default ProtectedRoute;