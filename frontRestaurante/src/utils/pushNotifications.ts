import { api } from '../api/axiosConfig';

const formatearError = (error: unknown): string => {
  if (error instanceof Error) {
    const axiosErr = error as Error & { response?: { status?: number; data?: unknown } };
    if (axiosErr.response) {
      return `HTTP ${axiosErr.response.status}: ${JSON.stringify(axiosErr.response.data)}`;
    }
    return `${error.name}: ${error.message}`;
  }
  return String(error);
};

const obtenerRegistroPush = async (): Promise<ServiceWorkerRegistration> => {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Este navegador no admite notificaciones Push.');
  }
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  return registration;
};

const convertirClavePublica = (clave: string): ArrayBuffer => {
  const base64 = clave.replace(/-/g, '+').replace(/_/g, '/');
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = window.atob(base64 + relleno);
  const bytes = new Uint8Array(binario.length);
  for (let index = 0; index < binario.length; index += 1) {
    bytes[index] = binario.charCodeAt(index);
  }

  const buffer = new ArrayBuffer(bytes.length);
  new Uint8Array(buffer).set(bytes);
  return buffer;
};

export const obtenerSuscripcionPush = async (): Promise<PushSubscription | null> => {
  const registration = await obtenerRegistroPush();
  return registration.pushManager.getSubscription();
};

export const activarNotificacionesPush = async (): Promise<PushSubscription> => {
  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch (error) {
    alert(`Error en requestPermission:\n${formatearError(error)}`);
    throw new Error('No se pudo solicitar permiso para las notificaciones. Intentá nuevamente.');
  }
  if (permission !== 'granted') {
    alert(`Permiso devuelto por el navegador: ${permission}`);
    throw new Error('Necesitás permitir las notificaciones para activar las alertas.');
  }

  const registration = await obtenerRegistroPush();
  const existing = await registration.pushManager.getSubscription();
  const { data } = await api.get<{ publicKey: string }>('/api/rest/push/public-key');
  if (!data.publicKey) {
    throw new Error('El servidor no tiene configuradas las claves Push.');
  }

  if (existing) {
    try {
      await api.post('/api/rest/push/subscribe', existing.toJSON());
      return existing;
    } catch (error) {
      alert(`Error reenviando existing al backend:\n${formatearError(error)}`);
      await existing.unsubscribe();
    }
  }

  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: convertirClavePublica(data.publicKey),
    });
  } catch (error) {
    alert(`Error en pushManager.subscribe:\n${formatearError(error)}`);
    throw new Error('No se pudo crear la suscripción Push. Intentá nuevamente.');
  }

  try {
    await api.post('/api/rest/push/subscribe', subscription.toJSON());
  } catch (error) {
    alert(`Error en POST /api/rest/push/subscribe:\n${formatearError(error)}`);
    throw new Error('No se pudo registrar la suscripción en el servidor. Intentá nuevamente.');
  }
  return subscription;
};

export const desactivarNotificacionesPush = async (): Promise<void> => {
  const registration = await obtenerRegistroPush();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  try {
    await api.delete('/api/rest/push/unsubscribe', {
      data: { endpoint: subscription.endpoint },
    });
  } catch (error: unknown) {
    console.warn('No se pudo quitar la suscripción Push del servidor; se limpiará localmente.', error);
  } finally {
    await subscription.unsubscribe();
  }
};