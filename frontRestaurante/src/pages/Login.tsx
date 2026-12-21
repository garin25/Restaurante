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

    const iniciarSesion = async (usuario: string, clave: string) => {
        setError(null);
        setIsLoading(true);

        try {
            const response = await api.post('/api/auth/login', {
                username: usuario,
                password: clave
            });

            login(response.data);
            navigate('/');

        } catch (err: unknown) {
            console.error("Error en login:", err);
            setError('Usuario o contraseña incorrectos');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await iniciarSesion(username, password);
    };

    return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center">
            <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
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

                <section className="mt-6 border-t border-slate-200 pt-5">
                    <h3 className="text-center text-sm font-bold text-slate-800 mb-3">
                        Acceso Rápido Demo
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { label: 'Demo Admin', username: 'admin@demo.com' },
                            { label: 'Demo Cocina', username: 'cocina@demo.com' },
                            { label: 'Demo Camarero', username: 'camarero@demo.com' },
                        ].map((demo) => (
                            <button
                                key={demo.username}
                                type="button"
                                disabled={isLoading}
                                onClick={() => iniciarSesion(demo.username, 'demo1234')}
                                className="rounded-lg border border-slate-300 px-2 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {demo.label}
                            </button>
                        ))}
                    </div>
                </section>

                <section className="mt-5">
                    <div className="grid grid-cols-2 gap-2">
                        <Link
                            to="/carta/1?mesa=1"
                            className="rounded-lg bg-slate-800 px-3 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-slate-700"
                        >
                            Carta Interactiva
                        </Link>
                        <Link
                            to="/carta/1/solo-lectura"
                            className="rounded-lg border border-slate-300 px-3 py-3 text-center text-sm font-bold text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-100"
                        >
                            Carta Solo Lectura
                        </Link>
                    </div>
                    <p className="mt-2 text-center text-xs text-slate-500">
                        Probá la carta interactiva para pedir desde la mesa o la versión de solo lectura para consultar el menú.
                    </p>
                </section>

                <p className="mt-4 text-center text-xs text-slate-400">
                    En producción, el servidor gratuito puede demorar ~30 segundos en responder la primera vez.
                </p>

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