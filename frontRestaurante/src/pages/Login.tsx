import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/axiosConfig';

const Login = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    
    // Herramientas de React Router y de nuestro Contexto
    const navigate = useNavigate();
    const { login } = useAuth();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault(); // Evitamos que la página se recargue al enviar el formulario
        setError(null);
        setIsLoading(true);

        try {
            // Hacemos el POST a nuestro endpoint de Spring Boot
            const response = await api.post('/api/auth/login', {
                username,
                password
            });

            // Si el backend responde 200 OK, nos devolverá el token, el username y el rol.
            // Le pasamos esa información a nuestra función login del Contexto.
            login(response.data);

            // Redirigimos al usuario al sistema (ej. a la pantalla de platos)
            navigate('/platos');

        } catch (err: unknown) {
            // Si el backend devuelve 403 (Forbidden) u otro error
            console.error("Error en login:", err);
            setError('Usuario o contraseña incorrectos');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center">
            <div className="bg-white p-8 rounded-xl shadow-2xl w-96">
                <h2 className="text-3xl font-bold text-center text-slate-800 mb-8">
                    Mi Restaurante
                </h2>

                {/* Mostrar mensaje de error si las credenciales fallan */}
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 text-sm text-center">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Usuario / Email
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            className="w-full border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-slate-500"
                            placeholder="juan@restaurante.com"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="w-full border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-slate-500"
                            placeholder="••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className={`w-full text-white font-bold py-3 rounded-lg transition-colors ${
                            isLoading ? 'bg-slate-400' : 'bg-slate-800 hover:bg-slate-700'
                        }`}
                    >
                        {isLoading ? 'Ingresando...' : 'Iniciar Sesión'}
                    </button>
                </form>

                <p className="text-center text-sm text-slate-600 mt-6">
                    ¿No tenés cuenta?{' '}
                    <Link to="/register" className="text-slate-900 font-semibold hover:underline">
                        Registrate aquí
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Login;