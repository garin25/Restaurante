import { createContext, useContext, useState, type ReactNode } from 'react';

// Lo que nos devuelve el backend al hacer login + el restauranteId extraído del JWT
interface User {
    username: string;
    rolPrincipal: string;
    token: string;
    restauranteId: number | null;
}

interface AuthContextType {
    user: User | null;
    login: (userData: Omit<User, 'restauranteId'>) => void;
    logout: () => void;
}

// Función auxiliar para leer el claim 'restauranteId' del JWT sin instalar librerías extra
const extraerRestauranteId = (token: string): number | null => {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(window.atob(base64));
        return payload.restauranteId ?? null;
    } catch {
        return null;
    }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(() => {
        const storedUser = localStorage.getItem('user');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    const login = (userData: Omit<User, 'restauranteId'>) => {
        const restauranteId = extraerRestauranteId(userData.token);
        const userConRestaurante: User = {
            ...userData,
            restauranteId,
        };

        setUser(userConRestaurante);
        localStorage.setItem('user', JSON.stringify(userConRestaurante));
        localStorage.setItem('token', userData.token);
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        
    };

    return (
        <AuthContext.Provider value={{ user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
    return context;
};