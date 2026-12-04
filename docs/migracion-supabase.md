# Migración InsForge → Supabase

Estado: **base de datos migrada y verificada (2026-12-04)**. InsForge no se ha modificado.
La app todavía usa InsForge: el cambio a `@supabase/supabase-js` es una fase aparte.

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
- **Pendiente:** login real con contraseña y con Google en Supabase (requiere la app migrada o el dashboard).

## Pendiente del usuario (dashboard de Supabase, contiene secretos)

- Proveedor Google (client id/secret) y URLs de redirección.
- SMTP y plantillas de email (InsForge tenía 5 plantillas).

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

### Siguiente fase

- Cambiar la app a `@supabase/supabase-js` (auth, datos, RPC, realtime con canales privados).
- `authSecurity.ts` usa la clave de servidor para `enforce_auth_rate_limit`: pasará a `service_role`.
- `profile` de InsForge está en `raw_user_meta_data` (`user_metadata` en el SDK).

## Fase 2: app migrada a Supabase (rama `feat/supabase`, sin commitear)

- `@insforge/sdk` sustituido por `@supabase/supabase-js`. Se mantiene la arquitectura: las rutas
  `/api/auth/*` gestionan la sesión (cookie de refresh httpOnly `__Host-`), el limitador de intentos
  y la validación de origen; Android sigue usando `NativeSession` con la misma respuesta
  `{ user, accessToken, refreshToken }`.
- OAuth con PKCE propio contra GoTrue (`/auth/v1/authorize` y `/auth/v1/token?grant_type=pkce`).
- Realtime: broadcast en canales privados (`list:<id>`, `user:<id>:lists`) con `self: false`.
- Eliminado el camino legacy para APKs sin `NativeSession` (muestran "Actualiza Cesta++").
- `profile` de InsForge = `user_metadata` de Supabase.
- Variables nuevas: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
  `NEXT_PUBLIC_INSFORGE_*` ya no se usan.

Verificado: `tsc --noEmit`, `pnpm lint`, `pnpm build`.

### Pendiente antes de poner en producción

1. ~~Aplicar `sql/supabase-realtime-policies.sql`~~ **Hecho (2026-12-04)**, migración `cesta_realtime_policies`.
2. `AUTH_RATE_LIMIT_SECRET` debe coincidir con el hash migrado en `app_security.auth_rate_limit_config`;
   en local las rutas de auth responden 503 (limitador no disponible).
3. Dashboard de Supabase → Authentication:
   - Proveedor Google (client id/secret; en Google Cloud añadir
     `https://mjjtusjeueblmelsxdfd.supabase.co/auth/v1/callback` como redirect URI).
   - Redirect URLs: `<APP_URL>/api/auth/oauth/callback`, `site.insforge.cestapp://oauth-callback`,
     `http://localhost:3000/api/auth/oauth/callback`.
   - Plantilla "Confirm signup" con `{{ .Token }}` (la app verifica con código de 6 dígitos).
   - SMTP propio (el de Supabase está muy limitado).
   - Realtime settings: desactivar "Allow public access".
4. Vercel: definir `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `NEXT_PUBLIC_APP_URL`, `AUTH_RATE_LIMIT_SECRET`; luego `CAPACITOR_SERVER_URL` para la APK.
5. Todas las sesiones de InsForge dejan de valer: cada usuario inicia sesión una vez (mismas
   credenciales).
