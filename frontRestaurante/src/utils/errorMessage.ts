import axios from 'axios';

export function extraerMensajeError(error: unknown, fallback: string): string {
    if (axios.isAxiosError<{ mensaje?: string }>(error)) {
        return error.response?.data?.mensaje || fallback;
    }
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return fallback;
}
