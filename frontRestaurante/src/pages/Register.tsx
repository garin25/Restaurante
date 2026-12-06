import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/axiosConfig';
import { extraerMensajeError } from '../utils/errorMessage';

type ModoRegistro = 'CREAR_RESTAURANTE' | 'UNIRSE_EQUIPO';
type RolEquipo = 'ROLE_CAMARERO' | 'ROLE_COCINERO';

const Register = () => {
    const [modoRegistro, setModoRegistro] = useState<ModoRegistro>('CREAR_RESTAURANTE');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [nombreRestaurante, setNombreRestaurante] = useState('');
    const [codigoInvitacion, setCodigoInvitacion] = useState('');
    const [rol, setRol] = useState<RolEquipo>('ROLE_CAMARERO');
    const [isLoading, setIsLoading] = useState(false);

    const navigate = useNavigate();
    const { login } = useAuth();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const payload =
                modoRegistro === 'CREAR_RESTAURANTE'
                    ? {
                          username,
                          password,
                          modoRegistro,
                          nombreRestaurante,
                      }
                    : {
                          username,
                          password,
                          modoRegistro,
                          codigoInvitacion,
                          rol,
                      };

            const response = await api.post('/api/auth/register', payload);
            login(response.data);
            toast.success(
                modoRegistro === 'CREAR_RESTAURANTE'
                    ? '¡Restaurante creado y sesión iniciada!'
                    : '¡Te uniste al equipo con éxito!'
            );
            navigate('/platos');
        } catch (err: unknown) {
            toast.error(extraerMensajeError(err, 'No se pudo completar el registro'));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
            <div className="bg-white p-8 rounded-xl shadow-2xl w-full max-w-md">
                <h2 className="text-3xl font-bold text-center text-slate-800 mb-6">
                    Crear Cuenta
                </h2>

                {/* Selector de dos pestañas */}
                <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-lg mb-6">
                    <button
                        type="button"
                        onClick={() => setModoRegistro('CREAR_RESTAURANTE')}
                        className={`py-2 px-3 text-sm font-semibold rounded-md transition-all ${
                            modoRegistro === 'CREAR_RESTAURANTE'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Crear mi Restaurante
                    </button>
                    <button
                        type="button"
                        onClick={() => setModoRegistro('UNIRSE_EQUIPO')}
                        className={`py-2 px-3 text-sm font-semibold rounded-md transition-all ${
                            modoRegistro === 'UNIRSE_EQUIPO'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Unirme a un Equipo
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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

                    {modoRegistro === 'CREAR_RESTAURANTE' ? (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Nombre del Restaurante
                            </label>
                            <input
                                type="text"
                                value={nombreRestaurante}
                                onChange={(e) => setNombreRestaurante(e.target.value)}
                                required
                                className="w-full border border-gray-300 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-slate-500"
                                placeholder="Ej: Pizzería Don José"
                            />
                        </div>
                    ) : (
                        <>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Código de Invitación
                                </label>
                                <input
                                    type="text"
                                    value={codigoInvitacion}
                                    onChange={(e) => setCodigoInvitacion(e.target.value.toUpperCase())}
                                    required
                                    className="w-full border border-gray-300 rounded-lg p-2.5 uppercase tracking-wider font-mono focus:outline-none focus:ring-2 focus:ring-slate-500"
                                    placeholder="PIZZ-A8F2"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Rol en el Equipo
                                </label>
                                <select
                                    value={rol}
                                    onChange={(e) => setRol(e.target.value as RolEquipo)}
                                    className="w-full border border-gray-300 rounded-lg p-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                                >
                                    <option value="ROLE_CAMARERO">Camarero</option>
                                    <option value="ROLE_COCINERO">Cocinero</option>
                                </select>
                            </div>
                        </>
                    )}

                    <button
                        type="submit"
                        disabled={isLoading}
                        className={`w-full text-white font-bold py-3 rounded-lg transition-colors mt-2 ${
                            isLoading ? 'bg-slate-400' : 'bg-slate-800 hover:bg-slate-700'
                        }`}
                    >
                        {isLoading ? 'Registrando...' : 'Registrarse'}
                    </button>
                </form>

                <p className="text-center text-sm text-slate-600 mt-6">
                    ¿Ya tenés cuenta?{' '}
                    <Link to="/login" className="text-slate-900 font-semibold hover:underline">
                        Iniciá sesión
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default Register;
