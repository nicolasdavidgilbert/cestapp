# Cesta++ — Resumen integral del proyecto

> Estado de referencia: 17 de agosto de 2026, actualizado el 4 de diciembre de 2026 tras migrar de InsForge a Supabase + Vercel (detalle en `docs/migracion-supabase.md`). Los recuentos de base de datos son una fotografía y cambiarán con el uso.

## 1. Propósito

Cesta++ es una aplicación web, PWA y Android para organizar compras y colaborar sobre listas de la compra. Sus objetivos actuales son:

1. Crear y gestionar listas de compra.
2. Mantener un catálogo personal de productos y su historial de precios.
3. Compartir listas con otras personas por email o enlace.
4. Sincronizar los cambios entre dispositivos en tiempo real.
5. Conservar una auditoría de las operaciones de negocio para trazabilidad y analítica futura.

La aplicación está publicada en [https://cestapp.nicogilbert.es](https://cestapp.nicogilbert.es).

## 2. Estado funcional actual

### Implementado

- Registro con email y verificación mediante código.
- Inicio de sesión con email y contraseña.
- Inicio de sesión con Google OAuth; el backend también admite GitHub, aunque la interfaz actual solo muestra Google.
- Sesiones web gestionadas por rutas propias de Next.js sobre Supabase Auth.
- Creación, renombrado y eliminación de listas.
- Adición de productos a listas, cantidades, marcado y desmarcado de artículos.
- Catálogo de productos con descripción, precio actual e historial de precios con su evolución; búsqueda sin tildes, orden, aviso de nombres repetidos, archivado y alta directa en una lista.
- Compartición de listas con usuarios registrados mediante email, con aviso por correo.
- Salida voluntaria de una lista compartida y cesión de la propiedad a un miembro.
- Enlaces de invitación revocables y con caducidad.
- Actualización en tiempo real de listas, artículos y cambios de participantes.
- Perfil, avatar generado o remoto y preferencia de tema.
- Caché local con TTL, reconciliación y separación por usuario.
- Auditoría automática y particionada de cambios de negocio.
- PWA instalable y aplicación Android basada en Capacitor.

### No implementado todavía

- Familias y catálogo familiar compartido.
- Selector de familia activa.
- Migración de productos y listas desde propiedad individual a propiedad familiar.
- Edición del precio manteniendo pulsado un producto dentro de una cesta.
- Movimiento o copia de contenido entre familias.
- Suite de pruebas de frontend con Vitest/Testing Library.

## 3. Arquitectura

```text
Navegador / PWA                         Android
       │                                  │
       │ cookies HttpOnly                 │ plugin nativo + Android Keystore
       └──────────────┬───────────────────┘
                      │
             Next.js App Router
       UI + rutas SSR + /api/auth/*
                      │
         @supabase/supabase-js 2.x
                      │
        Supabase Auth / Postgres / Realtime
                      │
          RLS + RPC + triggers de auditoría
```

La autorización real reside en PostgreSQL mediante RLS y funciones controladas. La interfaz, el tiempo real y la caché no sustituyen esas comprobaciones.

### Organización del código

- `app/`: rutas App Router, páginas, manifiesto PWA y API de autenticación.
- `src/features/auth/`: interfaz y servicios de autenticación web/nativa.
- `src/features/dashboard/`: listas, detalle, productos de una lista e invitaciones.
- `src/features/products/`: catálogo e historial de precios.
- `src/hooks/`: sesión protegida, caché y suscripciones reutilizables.
- `src/services/`: cliente Supabase, sesión de servidor, validación y seguridad de autenticación.
- `src/store/UserContext.tsx`: estado global de usuario y ciclo de sesión.
- `android/`: proyecto nativo Capacitor, plugins y recursos Android.
- `sql/`: esquema, RLS, auditoría, tiempo real y hardening.
- `docs/`: auditoría técnica, auditoría de seguridad e inventario reutilizable.

## 4. Versiones

### Aplicación web

| Componente | Versión instalada |
|---|---:|
| Aplicación | `0.1.0` |
| Next.js | `16.3.0` |
| React / React DOM | `19.2.4` |
| TypeScript | `5.9.3` |
| Tailwind CSS | `4.2.2` |
| ESLint | `9.39.4` |
| `@supabase/supabase-js` | `2.120.x` |
| Node usado localmente | `24.11.1` |
| pnpm usado localmente | `10.33.0` |

### Capacitor y Android

| Componente | Versión/configuración |
|---|---:|
| Capacitor Core / Android / CLI | `8.3.1` |
| `@capacitor/app` | `8.1.0` |
| `@capacitor/browser` | `8.0.3` |
| Android Gradle Plugin | `8.13.0` |
| Gradle Wrapper | `8.14.3` |
| Java | OpenJDK `21.0.11` |
| Android mínimo | API `24` |
| Android objetivo/compilación | API `36` |
| Versión Android | `versionName 1.2`, `versionCode 3` |

### Infraestructura

| Elemento | Estado |
|---|---|
| Backend | Supabase, proyecto `mjjtusjeueblmelsxdfd` (Postgres 17) |
| Host de API | `https://mjjtusjeueblmelsxdfd.supabase.co` |
| Hosting web | Vercel, proyecto `cestapp`, despliegue automático desde `main` |
| Dominio | `https://cestapp.nicogilbert.es` (CNAME en Strato); `cestapp-kappa.vercel.app` redirige con 308 |
| Correo | Resend (`no-reply@cestapp.nicogilbert.es`) como SMTP de Supabase Auth |
| Edge Functions | Ninguna |
| Storage Buckets | Ninguno |
| Antiguo backend | InsForge `Cesta++` (`cestapp.insforge.site`), sin escrituras desde la migración; se conserva como respaldo |

## 5. Rutas

### Interfaz

| Ruta | Función |
|---|---|
| `/` | Portada |
| `/sign-in` | Inicio de sesión y OAuth |
| `/sign-up` | Registro y verificación |
| `/dashboard` | Listas propias y compartidas |
| `/dashboard/[id]` | Detalle colaborativo de una lista |
| `/products` | Catálogo e historial de precios |
| `/invite/[token]` | Aceptación de invitaciones |
| `/dashboard/profile` | Perfil y preferencias |
| `/manifest.webmanifest` | Manifiesto PWA |
| `/pwa-icon/[size]` | Iconos PWA generados |

### API de autenticación web

- `/api/auth/sign-in`, `/sign-up`, `/verify-email`, `/refresh` y `/sign-out`.
- `/api/auth/oauth/start` y `/api/auth/oauth/callback` para OAuth con PKCE.
- `/api/auth/profile` para actualizar el perfil autenticado.

### API de autenticación Android

- `/api/auth/native/sign-in`, `/sign-up`, `/verify-email`, `/refresh` y `/sign-out`.
- `/api/auth/native/oauth/exchange` para canjear el código OAuth sin exponer el refresh token al WebView.

## 6. Autenticación y sesión

### Web y PWA

- Next.js gestiona el login mediante rutas propias que llaman a Supabase Auth; el navegador nunca usa `supabase.auth` directamente.
- El refresh token se guarda en cookie `HttpOnly`, `Secure` y `SameSite=Lax`.
- El navegador utiliza un access token de vida corta para Database y Realtime.
- La renovación pasa por `/api/auth/refresh`; el refresh token no se devuelve al JavaScript.
- OAuth utiliza PKCE generado por la app y el callback fijo `https://cestapp.nicogilbert.es/api/auth/oauth/callback`.
- Los redirects se validan contra rutas internas permitidas y un origen HTTPS configurado.

### Android

- La aplicación carga el frontend publicado mediante un WebView de Capacitor.
- `NativeSessionPlugin` guarda el refresh token cifrado con AES-GCM y Android Keystore.
- `NativeBrowserPlugin` solo abre por HTTPS la URL de autorización de Supabase (`/auth/v1/authorize`).
- El callback actual usa el esquema `site.insforge.cestapp://oauth-callback`.
- Se eliminan las cookies heredadas de sesión al migrar al almacenamiento seguro.

### Configuración de Auth en producción

- Proveedor OAuth habilitado: Google (GitHub no está activado en Supabase).
- Verificación de email obligatoria mediante código (Email OTP Length 6; la app acepta de 6 a 10 cifras).
- Longitud mínima de contraseña: 6; sin requisitos adicionales de complejidad.
- Registro habilitado.
- SMTP propio con Resend; límite de envío de Supabase en 30 correos/hora.
- Site URL `https://cestapp.nicogilbert.es`; redirects autorizados: callback web, `/sign-in` y callback nativo.

## 7. Modelo de datos actual

| Tabla | Responsabilidad |
|---|---|
| `shopping_lists` | Lista y propietario (`owner_id`) |
| `shopping_list_items` | Producto, cantidad y estado dentro de una lista |
| `products` | Catálogo personal, descripción, precio actual, creador y archivado (`archived_at`) |
| `price_history` | Cambios históricos de precio y autor |
| `list_shares` | Acceso directo de usuarios a una lista |
| `list_invite_links` | Tokens, caducidad, revocación y último uso |
| `user_activity_events` | Auditoría de negocio particionada por mes |
| `user_activity_events_enriched` | Vista analítica con nombres y fechas derivadas |
| `auth.users` | Usuarios gestionados por Supabase Auth |

### Relaciones y reglas relevantes

- Una lista pertenece a una persona y puede compartirse con otras mediante `list_shares`.
- Un producto pertenece a su creador; el precio actual es global para ese registro de producto.
- Un participante de una lista puede consultar los productos presentes en ella mediante funciones autorizadas.
- Cambiar el precio de un producto afecta a todas las listas que reutilicen ese mismo producto.
- La RLS actual impide que quien no gestiona el producto modifique su precio.
- Los cambios complejos de compartición y creación de productos para listas pasan por RPC controladas.

### Fotografía de producción

| Dato | Recuento |
|---|---:|
| Listas | 11 |
| Elementos de listas | 77 |
| Productos | 242 |
| Entradas de historial de precio | 118 |
| Comparticiones directas | 8 |
| Enlaces de invitación | 2 |
| Eventos de auditoría | 2.104 |
| Tamaño lógico informado | ~18 MB |

## 8. Tiempo real, caché y consistencia

- `list:<listId>` comunica cambios de una lista, artículos, miembros e invitaciones.
- `user:<userId>:lists` comunica cambios de visibilidad en el dashboard.
- Los canales son privados: las políticas RLS de `realtime.messages` deciden al unirse quién puede recibir o enviar en cada canal.
- `useSupabaseRealtimeChannel` centraliza suscripción, reintentos con espera creciente y limpieza, evitando dobles suscripciones durante refrescos de sesión.
- Dashboard y catálogo usan `useCachedCollection`: caché por usuario, TTL, reconciliación, recarga limitada y un único reintento tras renovar sesión.
- Las mutaciones de artículos aplican actualización optimista y rollback si la escritura falla.
- Un evento Realtime solo solicita una recarga; los datos vuelven a validarse mediante RLS.

## 9. Auditoría

- `user_activity_events` está particionada mensualmente por `created_at`.
- Hay particiones desde 2026-03 hasta 2027-02 y una partición `default` de seguridad.
- Los triggers auditan listas, artículos, productos, precios, comparticiones e invitaciones.
- Cada evento puede guardar actor, entidades afectadas, valores anterior/nuevo, versión y metadatos.
- La tabla principal y sus particiones tienen RLS y `FORCE ROW LEVEL SECURITY`.
- `anon` y `authenticated` no tienen acceso directo a las particiones; las lecturas autorizadas pasan por la tabla padre/vista.
- Un cron PostgreSQL ejecuta el mantenimiento mensual el día 1 a las 03:00 (`0 3 1 * *`).
- No hay borrado automático del histórico de negocio; la retención está desactivada.

## 10. Seguridad

### Medidas activas en producción

- RLS para listas, productos, precios, comparticiones, invitaciones y auditoría.
- Funciones `SECURITY DEFINER` con `search_path` fijo para evitar escalado por resolución de objetos.
- Inserción en `list_shares` restringida al propietario de la lista.
- Autorización específica de canales Realtime.
- Rate limiting distribuido para las rutas propias de autenticación.
- Secreto del limitador exclusivo de producción; PostgreSQL conserva solo su SHA-256.
- CSP restrictiva, HSTS, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, Permissions Policy y política de referrer.
- Origen de autenticación fijo mediante `NEXT_PUBLIC_APP_URL`; no se confía en cabeceras dinámicas del proxy.
- Refresh token web `HttpOnly` y refresh token Android cifrado con Keystore.
- Clerk eliminado y Next.js actualizado a `16.3.0`.
- Copia de seguridad `pre-security-hardening-2026-08-17` creada antes de promover el hardening.

### Riesgos y trabajo pendiente

- El rate limiting protege `/api/auth/*`, pero el endpoint directo de Supabase Auth sigue siendo accesible con la clave publicable; solo lo limitan los rate limits de Supabase.
- El callback Android utiliza un custom scheme que otra aplicación podría registrar. PKCE impide canjear el código sin verifier, pero no evita interceptar o bloquear la redirección. La solución futura es un Android App Link HTTPS verificado.
- La política de contraseña sigue siendo deliberadamente básica.
- Quedan revisiones de integridad y validación agrupadas en `SEC-09` de la auditoría.
- El Backend Advisor no puede lanzar un escaneo nuevo con la versión actual del backend; los flags RLS críticos se comprobaron directamente en PostgreSQL.
- `pnpm audit --prod` del 17-08-2026 informa 17 avisos transitivos: 1 crítico, 10 altos y 6 moderados. La mayoría llegan por herramientas de Capacitor (`tar`, `xmldom`, `brace-expansion`); los avisos de runtime en `ws` y `socket.io-parser` venían de `@insforge/sdk`, ya retirado; hay que repetir la auditoría. Deben revisarse mediante actualizaciones compatibles u overrides validados.

El documento histórico `docs/auditoria-seguridad.md` fue redactado antes del despliegue del 17-08-2026; sus textos “pendiente de producción” ya no representan por completo el estado actual.

## 11. Web, PWA y Android

### PWA

- Nombre: `Cesta++ - Listas de la compra`.
- Modo `standalone`, orientación vertical y scope `/`.
- Iconos de 192 y 512 píxeles, incluida variante `maskable`.
- La PWA consume el mismo despliegue Next.js que la web.

### Android release

- Nombre visible: `Cesta++`.
- Application ID: `site.insforge.cestapp`.
- Carga por defecto `https://cestapp.nicogilbert.es`.
- Icono adaptativo, redondo y monocromo propio.
- Firma release configurada mediante `android/keystore.properties`; el keystore permanece fuera del control de versiones.
- La aplicación desactiva backups Android de sus datos.

### Android debug

- Nombre visible: `Cesta++ Debug`.
- Application ID final: `site.insforge.cestapp.dev2` gracias a `applicationIdSuffix ".dev2"`.
- Puede instalarse junto a la versión release.
- `CAPACITOR_SERVER_URL` permite apuntar la build a un servidor alternativo; sin valor usa producción.

## 12. Variables de entorno

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase (también alimenta la CSP) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable de Supabase |
| `NEXT_PUBLIC_APP_URL` | Origen HTTPS confiable para redirects y cookies |
| `AUTH_RATE_LIMIT_SECRET` | Secreto exclusivo del servidor, mínimo 32 caracteres |
| `RESEND_API_KEY` | Clave de Resend solo de envío, para los avisos de lista compartida |
| `CAPACITOR_SERVER_URL` | URL opcional cargada por el contenedor Android |

No deben publicarse `.env.local`, `.vercel/`, keystores ni contraseñas de firma. En Vercel las cuatro variables web están definidas en Production y Preview.

## 13. Comandos habituales

```bash
pnpm install
pnpm dev
pnpm lint
pnpm build

pnpm cap:sync:android
pnpm apk:debug
pnpm apk:release
pnpm aab:release
```

Infraestructura:

```bash
vercel env ls                 # variables del proyecto cestapp
vercel ls --environment production
vercel deploy --prod          # normalmente no hace falta: cada push a main despliega
```

La base de datos se gestiona desde el dashboard de Supabase o su MCP (migraciones con nombre, nunca cambios sin revisar).

Antes de publicar: ejecutar lint/build, comprobar variables en Vercel, aplicar y verificar cualquier migración de Supabase y realizar pruebas de autenticación (web y APK).

## 14. Despliegue y control de versiones

- Rama principal y de producción: `main`. Vercel despliega cada push a `main` en `https://cestapp.nicogilbert.es`.
- La migración a Supabase entró por el PR #2 (`feat/supabase` → `main`), que también incorporó la rama `android`.
- El login solo funciona en el origen de `NEXT_PUBLIC_APP_URL`; las URLs por despliegue de Vercel devuelven 403 en `/api/auth/*`.
- APK release 1.2 (`versionCode` 3), firmada con la clave de release; se distribuye fuera de la tienda.
- Al cambiar de servidor (dominio o backend) hay que recompilar la APK con la nueva URL por defecto y subir `versionCode`.

## 15. Pruebas y calidad

- Validaciones disponibles: ESLint, TypeScript incluido en `next build` y build de producción.
- El repositorio solo conserva pruebas Android de ejemplo; no existe todavía una suite funcional automatizada del frontend.
- Las operaciones sensibles de RLS se han validado mediante SQL y pruebas con usuarios en el entorno de hardening.
- Para cambios de autenticación deben probarse login, registro, verificación, OAuth, refresh, logout, recarga, varias pestañas y Android real.
- Para Realtime deben utilizarse al menos dos cuentas y verificar alta/baja de suscripciones, cambios de lista y revocación de acceso.

## 16. Lógica reutilizable existente

- `useProtectedUser`: protección y redirección de páginas privadas.
- `useCachedCollection`: caché y recarga de colecciones.
- `useSupabaseRealtimeChannel`: suscripción Realtime privada con reintentos.
- `useListResources` y `useListItemMutations`: carga y mutaciones del detalle.
- Servicios separados para listas, productos, invitaciones y autenticación.
- Tipos compartidos para producto, colecciones, UI y eventos Realtime.
- `AppModal`, `CollectionPageHeader`, controles de formulario, estados asíncronos, toast y avatar reutilizables.
- Utilidades comunes de precios, RPC, errores, caché y composición de clases.

El inventario detallado está en `docs/logica-reutilizable.md`.

## 17. Próxima evolución acordada: familias

La siguiente ampliación está diseñada, pero todavía no implementada:

- Cada usuario tendrá una familia inicial permanente y podrá crear familias adicionales.
- Un usuario podrá pertenecer a varias familias.
- Listas, productos y precios pertenecerán siempre a una familia.
- Todos los miembros gestionarán el contenido; solo el propietario gestionará miembros y configuración.
- La compartición directa de listas será sustituida por pertenencia familiar.
- El propietario podrá invitar por email o enlace y expulsar miembros.
- Al salir el propietario de una familia adicional, la propiedad pasará al miembro más antiguo.
- El catálogo y las cachés se separarán por familia activa.
- El cambio de precio desde una cesta será atómico, familiar y quedará auditado.
- Se añadirá una suite de pruebas SQL y frontend.

Esta evolución exige una migración compatible, nuevas políticas RLS, RPC atómicas, canales Realtime familiares y retirada gradual de `list_shares`/`list_invite_links`.

## 18. Documentación relacionada

- `README.md`: puesta en marcha y descripción rápida.
- `docs/auditoria-seguridad.md`: hallazgos y pruebas de la auditoría de seguridad.
- `docs/auditoria-tecnica.md`: diseño de auditoría y particiones.
- `docs/logica-reutilizable.md`: inventario de componentes, hooks y servicios compartidos.
- `sql/`: migraciones y hardening ejecutables y versionados.

## 19. Resumen ejecutivo del estado

Cesta++ funciona en producción en `https://cestapp.nicogilbert.es` como gestor colaborativo de listas con catálogo personal, tiempo real, auditoría, web/PWA y Android, sobre Supabase y Vercel. El hardening de base de datos y autenticación se migró íntegro, Google OAuth y el registro con código por correo funcionan, y las sesiones se apoyan en rutas propias de servidor y almacenamiento nativo cifrado. Los dos frentes principales siguientes son resolver los avisos transitivos de dependencias y ejecutar la migración de colaboración basada en familias con edición atómica de precios.
