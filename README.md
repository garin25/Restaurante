![CI Pipeline](https://github.com/garin25/Restaurante/actions/workflows/ci.yml/badge.svg)

# Restaurante

Plataforma web para la gestión integral de restaurantes: organiza comandas, carta digital por QR, operación de cocina y stock de ingredientes, con actualizaciones en tiempo real para que el equipo trabaje coordinado.

## Arquitectura

Monorepo con una SPA que consume una API REST y recibe eventos de operación en vivo:

| Módulo | Tecnologías y responsabilidades |
| --- | --- |
| `backRestaurante/` | Java 21, Spring Boot 4, API REST, autenticación JWT, PostgreSQL y WebSockets. Maven mantiene compatibilidad de compilación con Java 17. |
| `frontRestaurante/` | React, TypeScript, Vite, Tailwind CSS y TanStack Query. Interfaz responsive mobile-first para gestión y carta QR. |

El backend aplica aislamiento multi-tenant por restaurante. La interfaz incluye flujos para administración, camareros, cocina y clientes del menú QR.

## Decisiones técnicas

- **Pedidos y alertas en tiempo real:** WebSockets con STOMP sobre SockJS distribuyen cambios de pedidos y avisos cuando una mesa solicita la cuenta en efectivo.
- **Alertas fuera de la aplicación:** Web Push con VAPID avisa a cocina y camareros cuando llega un pedido, queda listo o se solicita la cuenta. STOMP sigue actualizando la interfaz en vivo.
- **Pagos por restaurante:** Mercado Pago OAuth conecta una cuenta por restaurante; los tokens se guardan cifrados con AES-256 y Checkout Pro confirma pagos mediante webhook.
- **Stock seguro ante concurrencia:** el descuento de ingredientes se ejecuta en una transacción y usa bloqueo pesimista (`PESSIMISTIC_WRITE`) en base de datos para evitar condiciones de carrera entre pedidos simultáneos.
- **Acceso por roles:** autorización diferenciada para `ADMIN`, `CAMARERO` y `COCINERO` (además del rol de gestión `GERENTE`).
- **CI en cada cambio a `main`:** GitHub Actions ejecuta tests unitarios del backend con Mockito y el build/type-check del frontend en cada push y pull request dirigidos a `main`.
- **Diseño mobile-first:** las pantallas de gestión y la carta digital se adaptan a móvil y escritorio.

## Ejecutar en local

Requisitos: JDK 21, Node.js/npm y PostgreSQL. Creá una base de datos llamada `restaurante`.

### Backend

Desde la raíz del repositorio, prepará la configuración local a partir de la plantilla y completá las credenciales de PostgreSQL, JWT y Cloudinary (si vas a subir imágenes):

```powershell
cd backRestaurante
if (-not (Test-Path .\src\main\resources\application-local.properties)) {
    Copy-Item .\src\main\resources\application-local.properties.example `
        .\src\main\resources\application-local.properties
}
$env:SPRING_PROFILES_ACTIVE = "local"
$env:VAPID_PUBLIC_KEY = "<clave pública VAPID>"
$env:VAPID_PRIVATE_KEY = "<clave privada VAPID>"
$env:VAPID_SUBJECT = "mailto:admin@tuapp.com"
$env:MP_CLIENT_ID = "<client id de Mercado Pago>"
$env:MP_CLIENT_SECRET = "<client secret de Mercado Pago>"
$env:MP_TOKEN_SECRET = "<clave ASCII de exactamente 32 caracteres>"
$env:MP_REDIRECT_URI = "http://localhost:8080/api/rest/mercadopago/callback"
$env:FRONTEND_URL = "http://localhost:5173"
$env:BACKEND_URL = "http://localhost:8080"
.\mvnw.cmd spring-boot:run
```

La API queda disponible en `http://localhost:8080`.
La clave privada solo se configura en el backend. Para recibir alertas en dispositivos desplegados, serví el frontend mediante HTTPS; `localhost` también permite probar Service Workers localmente.
La URL de callback local debe coincidir con la registrada en la aplicación de Mercado Pago. En producción, `MP_REDIRECT_URI`, `FRONTEND_URL` y `BACKEND_URL` tienen defaults para los dominios desplegados; `MP_TOKEN_SECRET` no tiene un default y debe configurarse con una clave secreta de 32 caracteres ASCII.

### Frontend

En otra terminal, desde la raíz:

```powershell
cd frontRestaurante
npm install
$env:VITE_BACKEND_URL = "http://localhost:8080"
npm run dev
```

Vite muestra la dirección local de la aplicación (por defecto, `http://localhost:5173`).
## Video


https://github.com/user-attachments/assets/176e3274-1ddd-4c9b-b937-58059d2bf509


## Capturas
<img width="1587" height="730" alt="1r" src="https://github.com/user-attachments/assets/6d0f199c-a68c-4f06-af1f-83a84edea3f8" />
<img width="1587" height="731" alt="1 1r" src="https://github.com/user-attachments/assets/2cded9de-4f92-4cb8-944b-c2195f043b04" />
<img width="1591" height="730" alt="1 3r" src="https://github.com/user-attachments/assets/1509c94e-9e48-4fbd-a426-54c003f5c3d2" />
<img width="1581" height="730" alt="2r" src="https://github.com/user-attachments/assets/8686ad42-d554-40fa-986f-5d276df6b6a7" />
<img width="1586" height="729" alt="3r" src="https://github.com/user-attachments/assets/e394f02d-35f3-4752-9e5a-55d33837419d" />
<img width="1585" height="731" alt="4r" src="https://github.com/user-attachments/assets/5bede987-14ef-4991-a97f-95b90e2f1d4d" />
<img width="1584" height="731" alt="4 1r" src="https://github.com/user-attachments/assets/18b5ea32-8e0e-48ef-8fd6-ccd9a2db5af1" />
<img width="1583" height="732" alt="4 2r" src="https://github.com/user-attachments/assets/68c9727a-0502-48db-980f-0abfa64ac21a" />


