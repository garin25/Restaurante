# AGENTS.md — Guía para Agentes en Restaurante

Este repositorio es un sistema multi-tenant de gestión de restaurantes (menú QR, toma de pedidos, cocina en tiempo real por WebSockets, inventario de ingredientes y categorías).

## Estructura del Repositorio

- `backRestaurante/` — API REST y WebSockets en **Spring Boot 4.0.2** / **Java 17** / **PostgreSQL** / **Maven Wrapper** (`mvnw.cmd`).
  - `src/main/java/com/example/restaurante/config/` — Seguridad JWT (`SecurityConfig`, `JwtService`, `JwtAuthenticationFilter`), CORS, WebSocket STOMP (`/ws-restaurante`).
  - `src/main/java/com/example/restaurante/entidades/` — Entidades JPA (`Restaurante`, `Usuario`, `Producto`, `Categoria`, `Ingrediente`, `ProductoIngrediente`, `Pedido`, `DetallePedido`) y `enums/` (`RolNombre`, `TipoIngrediente`), `estado/` (`EstadoPedido`).
  - `src/main/java/com/example/restaurante/infraestructura/` — Repositorios Spring Data JPA.
  - `src/main/java/com/example/restaurante/dominio/` — Servicios de negocio y sus interfaces (`ServicioStock`, `ServicioCategoria`, `ServicioImagen`, `ServicioRestaurante`, `ServicioCamarero`, `ServicioCocinero`, `ServicioLogin`).
  - `src/main/java/com/example/restaurante/presentacion/` — Controladores REST (`/api/auth/**`, `/api/rest/**`, `/api/camarero/**`, `/api/cocinero/**`).
  - `src/main/java/com/example/restaurante/excepciones/` — Excepciones de dominio y `GlobalExceptionHandler`.
- `frontRestaurante/` — SPA en **React 19** + **TypeScript** + **Vite 7** + **Tailwind CSS v4** + **TanStack Query** + **React Hook Form** + **Zod**.
  - `src/api/axiosConfig.ts` — Cliente Axios con interceptor Bearer JWT (`VITE_BACKEND_URL`).
  - `src/context/AuthContext.tsx` — Estado de autenticación y extracción de `restauranteId` desde el JWT.
  - `src/pages/` — `Login`, `Platos`, `Pedidos`, `EditarPedido`, `Recursos`.
  - `src/components/` — Formularios, tarjetas de pedido/plato, carrusel y gestor de categorías.

## Reglas de Arquitectura y Negocio

1. **Aislamiento Multi-Tenant (`restauranteId`)**:
   - Nunca confíes en un `restauranteId` enviado desde el body o query del cliente autenticado. Obtenelo siempre desde el usuario autenticado (`Authentication`) en el controlador o desde el `slug` en rutas públicas (`/api/rest/public/**`).
   - Toda consulta y mutación sobre `Producto`, `Categoria`, `Ingrediente` o `Pedido` debe filtrar/validar pertenencia al `restauranteId` (ej. `findByIdAndRestauranteId`).
2. **Stock Transaccional Único (`ServicioStock`)**:
   - Toda verificación, descuento y devolución de stock de ingredientes debe pasar exclusivamente por `ServicioStock` (`@Transactional`).
   - Al descontar o devolver stock de un pedido, se deben agrupar las cantidades requeridas por `ingredienteId`, ordenar los IDs para prevenir deadlocks y adquirir lock pesimista (`PESSIMISTIC_WRITE`) antes de validar/actualizar `stockActual`.
   - Al eliminar un pedido en estado `PENDIENTE` o al editar un pedido (`ServicioCamareroImpl.editarPedidoCompleto`), siempre se debe devolver el stock correspondiente a través de `ServicioStock`.
3. **Categorías Dinámicas por Restaurante**:
   - Las categorías de productos pertenecen a cada restaurante (`Categoria` ligada a `Restaurante`), reemplazan al antiguo enum `TipoPlato`.
   - Los endpoints de escritura (`POST`/`PUT`/`DELETE` de categorías, creación de platos/ingredientes y subida de imágenes) requieren `ROLE_ADMIN` o `ROLE_GERENTE`.
4. **Imágenes con Cloudinary**:
   - La subida de fotos se realiza vía backend (`POST /api/rest/imagenes/upload` con `multipart/form-data`) hacia la API firmada de Cloudinary usando las variables de entorno `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` y `CLOUDINARY_FOLDER`. No exponer `api_secret` en el frontend.
5. **WebSockets STOMP**:
   - Las actualizaciones de pedidos se publican en `/topic/restaurante/{restauranteId}/pedidos`.
6. **Codificación y Git**:
   - Mantener `application.properties` en UTF-8 sin caracteres corruptos para que `maven-resources-plugin` no falle.
   - No hacer commits ni exponer credenciales reales (`.env`, `application.properties` con secretos productivos).

## Comandos Útiles (Windows PowerShell)

### Backend (`backRestaurante/`)
- Ejecutar tests unitarios: `cd backRestaurante; .\mvnw.cmd test`
- Compilar sin tests: `cd backRestaurante; .\mvnw.cmd compile`

### Frontend (`frontRestaurante/`)
- Instalar dependencias: `cd frontRestaurante; npm install`
- Servidor de desarrollo: `cd frontRestaurante; npm run dev`
- Typecheck + build de producción: `cd frontRestaurante; npm run build`
- Linter: `cd frontRestaurante; npm run lint`
