import axios from 'axios';

const MENSAJE_MP_DESCONECTADO =
    'Para generar el QR el admin debe conectar su Mercado Pago';
const ERROR_INICIO_PAGO = 'No se pudo iniciar el pago. Intentá nuevamente.';

export function extraerMensajeError(error: unknown, fallback: string): string {
    if (axios.isAxiosError<{ mensaje?: string; detail?: string }>(error)) {
        return error.response?.data?.mensaje || error.response?.data?.detail || fallback;
    }
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return fallback;
}

export function extraerMensajeErrorPago(error: unknown): string {
    const mensaje = extraerMensajeError(error, ERROR_INICIO_PAGO);
    if (mensaje !== MENSAJE_MP_DESCONECTADO) {
        return mensaje;
    }
    return axios.isAxiosError(error) && error.response?.status === 400
        ? mensaje
        : ERROR_INICIO_PAGO;
}
