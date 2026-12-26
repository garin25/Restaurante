self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    console.error('No se pudo interpretar el payload de la notificación Push.', error);
    payload = {};
  }

  const title = payload.title || 'Nueva alerta';
  const body = payload.body || '';
  const url = typeof payload.url === 'string'
      && payload.url.startsWith('/')
      && !payload.url.startsWith('//')
    ? payload.url
    : '/pedidos';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/push-icon.svg',
      data: { url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url;
  const destination = typeof url === 'string'
      && url.startsWith('/')
      && !url.startsWith('//')
    ? url
    : '/pedidos';
  const targetUrl = new URL(destination, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existingClient = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existingClient) {
        return existingClient.navigate(targetUrl).then((client) => client?.focus());
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
