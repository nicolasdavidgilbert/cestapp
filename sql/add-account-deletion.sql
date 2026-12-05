-- Borrado de cuentas desde la propia app, con 30 días para arrepentirse.
--
-- - El usuario pide la baja desde Perfil: public.request_account_deletion()
--   guarda la fecha en user_preferences.account_deletion_requested_at.
--   Mientras no pasen 30 días puede cancelarla (cancel_account_deletion()).
-- - Una tarea de pg_cron ejecuta cada hora public.purge_deleted_accounts(),
--   que borra o anonimiza las cuentas con la solicitud vencida mediante
--   public.erase_user_account():
--     * Listas propias: si están compartidas pasan al miembro que entró antes;
--       si no, se borran (con sus productos marcados, invitaciones y accesos).
--     * Accesos a listas ajenas e invitaciones creadas: se borran.
--     * Productos e historial de precios: se conservan anonimizados
--       (created_by = 'deleted-user', sin descripción).
--     * Registro de actividad: se quitan los identificadores del usuario y
--       se vacían los datos (old_data/new_data/metadata) de los eventos que
--       le mencionan o que eran de sus listas borradas.
--     * Por último se borra auth.users, que arrastra sesiones, identidades,
--       preferencias e historial de consentimiento (ON DELETE CASCADE).
--
-- Idempotente: se puede volver a ejecutar.

BEGIN;

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS account_deletion_requested_at timestamptz;

COMMENT ON COLUMN public.user_preferences.account_deletion_requested_at IS
  'Cuándo pidió el usuario borrar su cuenta. Se borra 30 días después salvo que la cancele.';

CREATE INDEX IF NOT EXISTS user_preferences_deletion_requested_idx
  ON public.user_preferences (account_deletion_requested_at)
  WHERE account_deletion_requested_at IS NOT NULL;

-- Pedir la baja (idempotente: repetirla no reinicia el plazo).
CREATE OR REPLACE FUNCTION public.request_account_deletion()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  requested_at timestamptz;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_preferences (user_id)
  VALUES (current_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  UPDATE public.user_preferences
  SET account_deletion_requested_at = COALESCE(account_deletion_requested_at, clock_timestamp())
  WHERE user_id = current_user_id
  RETURNING account_deletion_requested_at INTO requested_at;

  RETURN requested_at;
END;
$function$;

-- Cancelar la baja mientras siga pendiente.
CREATE OR REPLACE FUNCTION public.cancel_account_deletion()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  UPDATE public.user_preferences
  SET account_deletion_requested_at = NULL
  WHERE user_id = current_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.request_account_deletion() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_account_deletion() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_account_deletion() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_account_deletion() TO authenticated;

-- Borra o anonimiza todo lo de un usuario y elimina su cuenta. Solo para la
-- tarea programada y administración: ningún rol de la API puede ejecutarla.
CREATE OR REPLACE FUNCTION public.erase_user_account(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  anonymous_id constant text := 'deleted-user';
  user_key text := target_user_id::text;
  user_email text;
  owned_list record;
  new_owner text;
  deleted_list_ids uuid[] := '{}';
BEGIN
  SELECT u.email INTO user_email FROM auth.users u WHERE u.id = target_user_id;

  -- Listas propias: compartidas -> pasan al primer miembro; si no, se borran.
  FOR owned_list IN
    SELECT l.id FROM public.shopping_lists l WHERE l.owner_id = user_key FOR UPDATE
  LOOP
    new_owner := NULL;
    SELECT s.user_id INTO new_owner
    FROM public.list_shares s
    WHERE s.list_id = owned_list.id AND s.user_id <> user_key
    ORDER BY s.created_at, s.id
    LIMIT 1;

    IF new_owner IS NULL THEN
      deleted_list_ids := deleted_list_ids || owned_list.id;
      DELETE FROM public.shopping_lists WHERE id = owned_list.id;
    ELSE
      DELETE FROM public.list_shares WHERE list_id = owned_list.id AND user_id = new_owner;
      UPDATE public.shopping_lists SET owner_id = new_owner, updated_at = now() WHERE id = owned_list.id;
    END IF;
  END LOOP;

  -- Accesos a listas de otros e invitaciones que creó.
  DELETE FROM public.list_shares WHERE user_id = user_key;
  DELETE FROM public.list_invite_links WHERE created_by = user_key;

  -- Productos e historial de precios: se conservan sin autor.
  UPDATE public.products
  SET created_by = anonymous_id, description = NULL
  WHERE created_by = user_key;

  UPDATE public.price_history
  SET created_by = anonymous_id
  WHERE created_by = user_key;

  -- Actividad (al final, para incluir los eventos que generan los cambios de
  -- arriba): sin identificadores ni datos que le mencionen.
  UPDATE public.user_activity_events e
  SET actor_user_id = NULLIF(e.actor_user_id, user_key),
      target_user_id = NULLIF(e.target_user_id, user_key),
      old_data = CASE WHEN e.old_data IS NULL THEN NULL ELSE '{}'::jsonb END,
      new_data = CASE WHEN e.new_data IS NULL THEN NULL ELSE '{}'::jsonb END,
      metadata = '{}'::jsonb
  WHERE e.actor_user_id = user_key
     OR e.target_user_id = user_key
     OR e.list_id = ANY (deleted_list_ids)
     OR strpos(concat_ws(' ', e.old_data::text, e.new_data::text, e.metadata::text), user_key) > 0
     OR (user_email IS NOT NULL
         AND strpos(lower(concat_ws(' ', e.old_data::text, e.new_data::text, e.metadata::text)), lower(user_email)) > 0);

  -- La cuenta: arrastra sesiones, identidades, preferencias y consentimientos.
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$function$;

-- Ejecuta el borrado de las solicitudes con más de 30 días. Un fallo en una
-- cuenta no detiene las demás.
CREATE OR REPLACE FUNCTION public.purge_deleted_accounts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  pending record;
  erased integer := 0;
BEGIN
  FOR pending IN
    SELECT p.user_id
    FROM public.user_preferences p
    WHERE p.account_deletion_requested_at <= clock_timestamp() - interval '30 days'
    ORDER BY p.account_deletion_requested_at
  LOOP
    BEGIN
      PERFORM public.erase_user_account(pending.user_id);
      erased := erased + 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'purge_deleted_accounts: could not erase %: %', pending.user_id, SQLERRM;
    END;
  END LOOP;

  RETURN erased;
END;
$function$;

REVOKE ALL ON FUNCTION public.erase_user_account(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_deleted_accounts() FROM PUBLIC, anon, authenticated;

-- Cada hora (a y 17). cron.schedule con nombre actualiza la tarea si ya existe.
SELECT cron.schedule(
  'purge-deleted-accounts',
  '17 * * * *',
  'SELECT public.purge_deleted_accounts();'
);

COMMIT;
