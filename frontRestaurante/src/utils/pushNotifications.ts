import { api } from '../api/axiosConfig';

const obtenerRegistroPush = async (): Promise<ServiceWorkerRegistration> => {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Este navegador no admite notificaciones Push.');
  }
  return navigator.serviceWorker.register('/sw.js');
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
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Necesitás permitir las notificaciones para activar las alertas.');
  }

  const registration = await obtenerRegistroPush();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    const { data } = await api.get<{ publicKey: string }>('/api/rest/push/public-key');
    if (!data.publicKey) {
      throw new Error('El servidor no tiene configuradas las claves Push.');
    }
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: convertirClavePublica(data.publicKey),
    });
  }

  await api.post('/api/rest/push/subscribe', subscription.toJSON());
  return subscription;
};

export const desactivarNotificacionesPush = async (): Promise<void> => {
  const registration = await obtenerRegistroPush();
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  await api.delete('/api/rest/push/unsubscribe', {
    data: { endpoint: subscription.endpoint },
  });
  await subscription.unsubscribe();
};
