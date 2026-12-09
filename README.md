# Restaurante

Sistema web de gestión para restaurantes que reúne administración del local, operación de pedidos y una carta digital accesible mediante QR. El repositorio contiene una SPA en React y una API REST en Spring Boot, con PostgreSQL como base de datos y actualizaciones de pedidos en tiempo real.

## Arquitectura

La aplicación es multi-tenant: los productos, categorías, ingredientes, pedidos y recursos pertenecen a un restaurante. En las operaciones autenticadas, el backend obtiene el `restauranteId` del usuario y su token JWT, y valida la pertenencia de los recursos antes de operar. La carta QR y los pedidos públicos identifican el comercio por el `restauranteId` de la ruta.

```text
Navegador (React / Vite)
    | REST + JWT                    | STOMP sobre SockJS
    v                               v
API Spring Boot <----------------> /ws-restaurante
    |
    v
PostgreSQL
```

### Perfiles de uso

- **Admin:** administra el restaurante, consulta métricas de ventas y productos, repone stock y gestiona platos, categorías y recursos.
- **Cocina:** recibe pedidos y los pasa al estado de preparación.
- **Camarero:** consulta y gestiona pedidos, puede editar pedidos pendientes y marcar pedidos como entregados.
- **Menú digital QR:** permite al cliente consultar la carta pública, enviar pedidos para su mesa y solicitar la cuenta, sin iniciar sesión.
- **Gerente:** rol adicional contemplado por el sistema para tareas de gestión autorizadas.

## Stack tecnológico

**Frontend**

- React 19, TypeScript 5.9 y Vite 7.
- TanStack Query 5 para consultas, mutaciones y caché del estado remoto.
- Tailwind CSS 4.
- React Router, Axios, React Hook Form y Zod.
- STOMP.js y SockJS para escuchar actualizaciones de pedidos.

**Backend**

- Java 17 y Spring Boot 4.0.2.
- Spring Web MVC, Spring Data JPA, Spring Security y JWT (JJWT).
- WebSocket con STOMP y SockJS.
- PostgreSQL y Maven Wrapper.
- Cloudinary para la carga de imágenes de productos.

## Decisiones técnicas

- **Comandas en tiempo real:** el backend publica eventos en `/topic/restaurante/{restauranteId}/pedidos`. El cliente QR se conecta al endpoint `/ws-restaurante` usando STOMP sobre SockJS, y las vistas de pedidos pueden refrescar sus datos al recibir cambios.
- **Stock consistente por receta:** al descontar o devolver stock, el servicio agrupa el consumo por ingrediente, adquiere bloqueos pesimistas (`PESSIMISTIC_WRITE`) en orden de ID y realiza los cambios dentro de una transacción. Esto reduce las condiciones de carrera y el riesgo de deadlocks ante pedidos concurrentes.
- **Autenticación y aislamiento:** Spring Security usa una API sin estado con JWT. El token incluye el `restauranteId`; las operaciones autenticadas derivan el comercio del usuario autenticado, no de un valor confiado al cliente.
- **Configuración por entorno:** `application.properties` activa por defecto el perfil `local` y admite configuración por variables de entorno. Las claves de JWT, base de datos y Cloudinary se configuran localmente; no se deben incluir credenciales reales en el repositorio.

## Ejecución local

### Requisitos

- Java 17.
- Node.js y npm.
- PostgreSQL con una base de datos llamada `restaurante`.

### 1. Configurar y ejecutar el backend

Desde PowerShell, en la raíz del repositorio:

```powershell
cd backRestaurante

if (-not (Test-Path .\src\main\resources\application-local.properties)) {
    Copy-Item .\src\main\resources\application-local.properties.example `
        .\src\main\resources\application-local.properties
}
```

Editá `src\main\resources\application-local.properties` y completá los valores locales, en particular:

- `spring.datasource.password`: contraseña del usuario de PostgreSQL.
- `jwt.secret.key`: clave de firma JWT en Base64.
- `cloudinary.cloud-name`, `cloudinary.api-key` y `cloudinary.api-secret`: credenciales de Cloudinary si vas a usar la carga de imágenes.

La URL y el usuario de PostgreSQL tienen valores predeterminados en `application.properties` (`jdbc:postgresql://localhost:5432/restaurante` y `postgres`). Si tu instalación difiere, configuralos también localmente. Creá la base de datos antes de iniciar la API.

Iniciá el backend con el perfil local:

```powershell
$env:SPRING_PROFILES_ACTIVE = "local"
.\mvnw.cmd spring-boot:run
```

La API queda disponible en `http://localhost:8080`. El perfil `local` es también el predeterminado si no se define `SPRING_PROFILES_ACTIVE`.

### 2. Instalar y ejecutar el frontend

En otra terminal, desde la raíz:

```powershell
cd frontRestaurante
npm install
$env:VITE_BACKEND_URL = "http://localhost:8080"
npm run dev
```

Vite muestra en la terminal la dirección local de la aplicación (por defecto, `http://localhost:5173`). Para acceder a la carta pública, usá la ruta `/carta/{restauranteId}` con el identificador de un restaurante existente.

### Comprobaciones de desarrollo

```powershell
# Desde frontRestaurante
npm run build
npm run lint

# Desde backRestaurante
.\mvnw.cmd test
```

## Demo y capturas

- **Demo en vivo:** próximamente; agregar el enlace cuando esté disponible.
- **Capturas de pantalla:** próximamente.
