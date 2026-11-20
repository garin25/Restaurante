import { createContext, useContext, useState,type ReactNode } from 'react';

// Lo que nos devuelve el backend al hacer login
interface User {
    username: string;
    rolPrincipal: string;
    token: string;
}

interface AuthContextType {
    user: User | null;
    login: (userData: User) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    
    // Al cargar la app, revisamos si ya había un usuario guardado (por si el usuario apretó F5)
    const [user, setUser] = useState<User | null>(() => {
        const storedUser = localStorage.getItem('user');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    // Función que llamaremos cuando el backend nos responda el /login con éxito
    const login = (userData: User) => {
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData)); // Guardamos los datos
        localStorage.setItem('token', userData.token); // Guardamos el token suelto para el interceptor
    };

    // Función para el botón de "Cerrar Sesión"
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

// Hook personalizado para usar el contexto fácilmente en cualquier componente
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth debe usarse dentro de un AuthProvider");
    return context;
};