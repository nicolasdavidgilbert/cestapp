# Migración InsForge → Supabase

Estado (2026-12-04): **migración completada**. Base de datos migrada y verificada, app en
`@supabase/supabase-js` (fusionada en `main`), web en Vercel (`https://cestapp.nicogilbert.es`),
APK 1.2 apuntando a ella y correo de verificación por Resend. InsForge no se ha modificado y queda
como respaldo.

- Origen: InsForge `Cesta++` (eu-central).
- Destino: Supabase `mjjtusjeueblmelsxdfd` (Postgres 17, vacío salvo el trigger `ensure_rls` de fábrica).
- Copia de seguridad local verificada (fuera del repo, permisos 700): `../cesta-migration-backup/`
  - `data/*.json`: volcado completo de cada tabla (sin límite de filas).
  - `schema/*.json`: catálogo (columnas, restricciones, índices, funciones, triggers, políticas, grants).
  - Contiene hashes de contraseñas y datos personales: no subir a git ni compartir.

## Inventario

| Objeto | Filas |
| --- | --- |
| `auth.users` | 17 (9 con contraseña bcrypt `$2b$`, 8 solo Google, 1 anónimo, 1 admin) |
| `auth.user_providers` | 8 (Google) |
| `public.products` | 342 |
| `public.shopping_lists` | 14 |
| `public.shopping_list_items` | 98 |
| `public.price_history` | 118 |
| `public.list_shares` | 8 |
| `public.list_invite_links` | 2 |
| `public.user_activity_events` (particionada por mes) | 2966 |
| `app_security.auth_rate_limit_config` / `auth_rate_limits` | 1 / 21 |
| Storage, edge functions, schedules | 0 |

Además: 26 funciones propias, 8 triggers, 30 políticas RLS, 1 vista (`user_activity_events_enriched`),
2 canales realtime (`list:%`, `user:%:lists`) y un job de `pg_cron` para mantener particiones.

## Decisiones de adaptación

1. **Usuarios**: se insertan en `auth.users` con el **mismo UUID**, email, `encrypted_password` (bcrypt, compatible
   con GoTrue: las contraseñas siguen funcionando), `email_confirmed_at`, fechas y `profile` → `raw_user_meta_data`.
   Se crean `auth.identities` (`email` y `google` con el `provider_account_id` como `provider_id`).
   El usuario anónimo conserva `is_anonymous`. `is_project_admin` se guarda en `raw_app_meta_data`.
   Los `access_token`/`refresh_token` de Google de InsForge **no** se copian (Supabase emite los suyos); quedan solo en la copia local.
2. **Identidad en RLS**: `requesting_user_id()` lee `sub` del JWT, que Supabase también emite → se mantiene igual.
3. **Rol `project_admin`** (no existe en Supabase) → sus grants pasan a `service_role`.
4. **pgcrypto**: en Supabase vive en el esquema `extensions` → `public.digest` pasa a `extensions.digest`.
5. **Realtime**: `realtime.publish(canal, evento, payload)` → `realtime.send(payload, evento, canal, true)` con canales
   privados; la autorización de canales pasa a políticas RLS sobre `realtime.messages` usando `realtime.topic()` y las
   mismas funciones `can_access_realtime_channel` / `can_publish_realtime_message`.
6. **Orden de carga sin perder información**: tablas y restricciones → usuarios → datos → funciones, triggers y políticas.
   Así los triggers `set_created_by_*` y de auditoría no reescriben `created_by` ni generan eventos falsos.
7. **Extensiones**: `vector` y `http` no se usan en ninguna columna ni función propia → no se migran.
   `pg_cron` es necesaria para el mantenimiento de particiones.

## Verificación

- Conteo de filas por tabla idéntico en origen y destino.
- Comparación fila a fila con la exportación (`EXCEPT ALL` en ambos sentidos), en lugar de checksums.
- Asesores de seguridad y rendimiento de Supabase sin avisos nuevos.
- Login real comprobado tras la fase 2: web (dev server), APK con Google contra producción y registro
  con código por correo en producción.

## Configuración del dashboard de Supabase

Ver «Estado de producción» al final del documento.

## Resultado (2026-12-04)

Ejecutado con `psql` (imagen `postgres:17`) por la conexión Session pooler, en este orden:
`out/01_schema.sql` → `scripts/02_data.sql` → `out/03_post.sql`, cada uno en una sola transacción.
Los scripts están en `../cesta-migration-backup/` (fuera del repo: contienen datos personales).

`scripts/04_verify.sql` compara cada tabla fila a fila con la exportación (`EXCEPT ALL` en ambos sentidos):

| Tabla | Origen | Destino | Faltan | Sobran |
| --- | --- | --- | --- | --- |
| shopping_lists | 14 | 14 | 0 | 0 |
| products | 342 | 342 | 0 | 0 |
| shopping_list_items | 98 | 98 | 0 | 0 |
| price_history | 118 | 118 | 0 | 0 |
| list_shares | 8 | 8 | 0 | 0 |
| list_invite_links | 2 | 2 | 0 | 0 |
| user_activity_events | 2966 | 2966 | 0 | 0 |
| auth_rate_limits / config | 21 / 1 | 21 / 1 | 0 | 0 |
| auth.users (id, email, hash, fechas, perfil) | 17 | 17 | 0 | 0 |
| auth.identities google / email | 8 / 9 | 8 / 9 | 0 | 0 |

- Esquema: 26 tablas, 26 funciones, 141 índices, 74 restricciones, 30 políticas, 8 triggers, 1 vista: igual que en InsForge.
- RLS probado con JWT simulado: un usuario ve solo sus listas/productos/eventos; `anon` no ve nada.
- `pg_cron`: job `maintain-user-activity-partitions` (`0 3 1 * *`).
- Tras la carga, InsForge sigue con los mismos conteos y marcas de tiempo: no entraron datos nuevos.

### Avisos del asesor de Supabase (heredados de InsForge, sin cambiar)

- Funciones `SECURITY DEFINER` ejecutables por `anon`/`authenticated` (mismos permisos que en origen).
- `requesting_user_id()` sin `search_path` fijo.
- Particiones con RLS y sin políticas (solo se accede a través de la tabla padre).
- Protección de contraseñas filtradas desactivada (ajuste de Auth en el dashboard).

## Fase 2: app migrada a Supabase (PR #2, fusionado en `main`)

- `@insforge/sdk` sustituido por `@supabase/supabase-js`. Se mantiene la arquitectura: las rutas
  `/api/auth/*` gestionan la sesión (cookie de refresh httpOnly `__Host-`), el limitador de intentos
  y la validación de origen; Android sigue usando `NativeSession` con la misma respuesta
  `{ user, accessToken, refreshToken }`.
- OAuth con PKCE propio contra GoTrue (`/auth/v1/authorize` y `/auth/v1/token?grant_type=pkce`).
- Realtime: broadcast en canales privados (`list:<id>`, `user:<id>:lists`) con `self: false`. Las
  suscripciones se reintentan con espera creciente (1 s → 30 s) tras `CHANNEL_ERROR`/`TIMED_OUT`; la
  primera conexión del proyecto falló con `MissingPartition` mientras Supabase creaba las particiones
  diarias de `realtime.messages`.
- Políticas de `realtime.messages` corregidas (migración `cesta_realtime_policies`, mismo SQL que
  `sql/supabase-realtime-policies.sql`): Supabase autoriza al unirse al canal, sin conocer el evento.
  Recibir: solo quien tiene acceso al canal. Enviar: igual, más avisos al dashboard de otro usuario
  (`user:<uuid>:lists`), como en InsForge.
- Eliminado el camino legacy para APKs sin `NativeSession` (muestran "Actualiza Cesta++").
- `profile` de InsForge = `user_metadata` de Supabase.
- Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL`,
  `AUTH_RATE_LIMIT_SECRET`. `NEXT_PUBLIC_INSFORGE_*` ya no se usan.
- Limitador de intentos: el secreto original de InsForge no era recuperable (solo se guarda su
  SHA-256), así que se generó uno nuevo y su hash sustituyó al migrado en
  `app_security.auth_rate_limit_config`. Local y Vercel usan **el mismo** `AUTH_RATE_LIMIT_SECRET`
  porque comparten base de datos.

Verificado: `tsc --noEmit`, `pnpm lint`, `pnpm build`; rutas de auth en local (401 sin sesión,
credenciales falsas, inicio de OAuth); políticas de realtime con JWT simulado; login y realtime entre
dos sesiones en el servidor de desarrollo.

## Fase 3: despliegue

- **Web:** Vercel, proyecto `cestapp` (Git → `main`, despliegue automático en cada push).
  Dominio de producción `https://cestapp.nicogilbert.es` (CNAME en Strato hacia Vercel); también
  responde `cestapp-kappa.vercel.app`, pero ahí y en las URLs por despliegue
  (`cestapp-<hash>-….vercel.app`) el login devuelve 403 porque no coinciden con `NEXT_PUBLIC_APP_URL`.
  `NEXT_PUBLIC_APP_URL` es obligatoria también en el build (las rutas de auth la validan al cargar).
  Comprobado en producción: páginas, manifest e iconos 200; `/api/auth/refresh` sin sesión 401;
  inicio de OAuth con `redirect_to` hacia `cestapp.nicogilbert.es`; CSP con `connect-src` solo hacia
  `mjjtusjeueblmelsxdfd.supabase.co`; HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **Iconos web:** favicon, `icon.svg`, `apple-icon.png` y los de la PWA salen del logo de
  `resources/cestapp-icon*.svg` (antes se generaba un «C+»).
- **Android:** `capacitor.config.ts` apunta por defecto a `https://cestapp.nicogilbert.es`.
  APK release 1.2 (`versionCode` 3), firmada con la misma clave que las anteriores (se instala encima).
  La APK no habla con la base de datos: carga la web de Vercel, que usa Supabase en la nube.
  La 1.1 apuntaba a `cestapp-kappa.vercel.app` y ya no puede iniciar sesión.
  Login con Google en el móvil comprobado.
- **Correo:** Resend con el dominio `cestapp.nicogilbert.es` (región EU), registros en Strato desde
  `nicogilbert.es` → «Registros TXT y CNAME»: TXT `resend._domainkey.cestapp` (DKIM) y CNAME
  `send.cestapp` y `rsend.cestapp`. SMTP en Supabase: `smtp.resend.com:465`, usuario `resend`,
  remitente `no-reply@cestapp.nicogilbert.es`; la API key solo está en Supabase. Límite de envío de
  Supabase subido a 30/h. Plantilla «Confirm signup» con `{{ .Token }}`.
  - **Email OTP Length** debe ser 6 (venía en 8). La app acepta de 6 a 10 cifras desde `874de4a`.
  - Registrarse con un correo que ya tiene cuenta no envía nada (`user_repeated_signup`): Supabase
    responde igual a propósito para no revelar qué correos existen.

## Estado de producción

Hecho:

- [x] Políticas de realtime corregidas.
- [x] `AUTH_RATE_LIMIT_SECRET` nuevo en local y en Vercel, hash actualizado en Supabase.
- [x] Proveedor Google en Supabase (redirect URI de Google Cloud:
      `https://mjjtusjeueblmelsxdfd.supabase.co/auth/v1/callback`).
- [x] Redirect URLs con `site.insforge.cestapp://oauth-callback` (comprobado con el login en Android).
- [x] Vercel con las 4 variables, dominio `cestapp.nicogilbert.es` y desplegado.
- [x] APK 1.2 compilada e instalada en un móvil de prueba.
- [x] `cestapp-kappa.vercel.app` redirige con 308 a `cestapp.nicogilbert.es`.
- [x] README y `cesta++.md` actualizados a Supabase, Vercel y el dominio propio.
- [x] Site URL `https://cestapp.nicogilbert.es` y Redirect URLs comprobadas (2026-12-04) con
      redirecciones de `/auth/v1/verify`: permitidas `cestapp.nicogilbert.es` (`/sign-in` y
      `/api/auth/oauth/callback`), las mismas de `saturno.taile4db48.ts.net:8443` (desarrollo) y
      `site.insforge.cestapp://oauth-callback`; rechazadas `cestapp.insforge.site`, `cestapp-kappa`
      y dominios ajenos.
- [x] SMTP con Resend, plantilla con código y registro por correo probado en producción
      (la cuenta de prueba se borró después).

Pendiente:

- [ ] Probar en producción el login con contraseña (web y APK) y el login con Google en la web.
- [ ] Confirmar que «Allow public access» está desactivado en Realtime settings.
- [ ] Avisar a los usuarios: actualizar a la APK 1.2 e iniciar sesión una vez (mismas credenciales;
      las sesiones de InsForge dejan de valer).
- [ ] Tras unos días sin incidencias: borrar `../cesta-migration-backup/.supabase-db-url` (contiene la
      contraseña de la base de datos), valorar rotar esa contraseña y decidir qué hacer con InsForge
      (`cestapp.insforge.site`) y con la copia local.
- [ ] Opcional: quitar `@insforge/cli` de las dependencias de desarrollo y las variables
      `NEXT_PUBLIC_INSFORGE_*` de `.env.local`;
      borrar la cuenta «Prueba1» si no se usa; corregir los avisos heredados del asesor de Supabase.
