import axios from 'axios';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';

export const api = axios.create({
    baseURL: BACKEND_URL,
});

// El Interceptor: Se ejecuta ANTES de que la petición salga hacia Spring Boot
api.interceptors.request.use((config) => {
    // Buscamos el token en el almacenamiento del navegador
    const token = localStorage.getItem('token');

    // Si existe, lo metemos en la cabecera Authorization
    if (token && !config.url?.includes('/login')) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
}, (error) => {
    return Promise.reject(error);
});