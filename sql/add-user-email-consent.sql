-- Consentimiento para recibir correos con novedades de Cesta++.
--
-- - public.user_preferences: una fila por usuario (clave = auth.users.id) con
--   el estado actual del consentimiento, cuándo se fijó, desde dónde y qué
--   versión de la política de privacidad estaba vigente.
-- - public.user_email_consent_events: historial inmutable de cada cambio para
--   poder demostrar el consentimiento (art. 7.1 RGPD). Solo lo escribe un
--   trigger; los usuarios no tienen acceso directo.
-- - Un trigger en auth.users crea la fila al registrarse. Solo acepta la
--   suscripción si el registro la marca de forma explícita
--   (raw_user_meta_data.signup_update_emails_opt_in = true); los registros con
--   Google y cualquier otro caso quedan sin suscribir.
-- - Los usuarios existentes se rellenan como NO suscritos.
--
-- Idempotente: se puede volver a ejecutar sin duplicar objetos ni filas.

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  update_emails_opt_in boolean NOT NULL DEFAULT false,
  update_emails_changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  update_emails_source text NOT NULL DEFAULT 'default'
    CHECK (update_emails_source IN ('default', 'backfill', 'sign_up', 'profile', 'admin')),
  update_emails_policy_version text
    CHECK (update_emails_policy_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  privacy_policy_version_at_signup text
    CHECK (privacy_policy_version_at_signup ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

COMMENT ON TABLE public.user_preferences IS
  'Preferencias del usuario. update_emails_opt_in: acepta correos con novedades de la app (opt-in, por defecto false).';

CREATE TABLE IF NOT EXISTS public.user_email_consent_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  opted_in boolean NOT NULL,
  source text NOT NULL
    CHECK (source IN ('default', 'backfill', 'sign_up', 'profile', 'admin')),
  policy_version text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS user_email_consent_events_user_created_idx
  ON public.user_email_consent_events (user_id, created_at DESC);

COMMENT ON TABLE public.user_email_consent_events IS
  'Historial inmutable de cambios del consentimiento de correos con novedades.';

-- Permisos: nada por defecto; el usuario autenticado solo lee su fila y solo
-- puede cambiar el consentimiento y la versión de la política que acepta.
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_email_consent_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_preferences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.user_email_consent_events FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.user_preferences TO authenticated;
GRANT UPDATE (update_emails_opt_in, update_emails_policy_version)
  ON TABLE public.user_preferences TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_preferences TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.user_email_consent_events TO service_role;

DROP POLICY IF EXISTS user_preferences_select_own ON public.user_preferences;
CREATE POLICY user_preferences_select_own ON public.user_preferences
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_preferences_update_own ON public.user_preferences;
CREATE POLICY user_preferences_update_own ON public.user_preferences
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_preferences_service_role ON public.user_preferences;
CREATE POLICY user_preferences_service_role ON public.user_preferences
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS user_email_consent_events_service_role ON public.user_email_consent_events;
CREATE POLICY user_email_consent_events_service_role ON public.user_email_consent_events
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

-- Marca de tiempo y origen los fija el servidor, nunca el cliente.
CREATE OR REPLACE FUNCTION public.set_user_preferences_metadata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  NEW.user_id := OLD.user_id;
  NEW.created_at := OLD.created_at;
  NEW.privacy_policy_version_at_signup := OLD.privacy_policy_version_at_signup;
  NEW.updated_at := clock_timestamp();

  IF NEW.update_emails_opt_in IS DISTINCT FROM OLD.update_emails_opt_in THEN
    NEW.update_emails_changed_at := clock_timestamp();
    NEW.update_emails_source := CASE
      WHEN current_user = 'authenticated' THEN 'profile'
      WHEN NEW.update_emails_source IS DISTINCT FROM OLD.update_emails_source THEN NEW.update_emails_source
      ELSE 'admin'
    END;
  ELSE
    NEW.update_emails_changed_at := OLD.update_emails_changed_at;
    NEW.update_emails_source := OLD.update_emails_source;
    NEW.update_emails_policy_version := OLD.update_emails_policy_version;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_user_preferences_metadata() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_set_user_preferences_metadata ON public.user_preferences;
CREATE TRIGGER trg_set_user_preferences_metadata
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_user_preferences_metadata();

-- Historial: cada alta y cada cambio real del consentimiento.
CREATE OR REPLACE FUNCTION public.log_user_email_consent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT'
     OR NEW.update_emails_opt_in IS DISTINCT FROM OLD.update_emails_opt_in THEN
    INSERT INTO public.user_email_consent_events (user_id, opted_in, source, policy_version, created_at)
    VALUES (
      NEW.user_id,
      NEW.update_emails_opt_in,
      NEW.update_emails_source,
      NEW.update_emails_policy_version,
      NEW.update_emails_changed_at
    );
  END IF;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.log_user_email_consent() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_log_user_email_consent ON public.user_preferences;
CREATE TRIGGER trg_log_user_email_consent
  AFTER INSERT OR UPDATE OF update_emails_opt_in ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.log_user_email_consent();

-- Alta automática al crear la cuenta (contraseña, Google o administración).
-- No debe fallar nunca: un error aquí impediría registrarse a cualquiera.
CREATE OR REPLACE FUNCTION public.create_user_preferences_for_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  metadata jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  -- COALESCE: sin la clave (Google, administración) la comparación da NULL.
  opted_in boolean := COALESCE((metadata -> 'signup_update_emails_opt_in') = 'true'::jsonb, false);
  policy_version text := metadata ->> 'signup_privacy_policy_version';
BEGIN
  IF policy_version IS NULL OR policy_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    policy_version := NULL;
  END IF;

  INSERT INTO public.user_preferences (
    user_id,
    update_emails_opt_in,
    update_emails_source,
    update_emails_policy_version,
    privacy_policy_version_at_signup
  )
  VALUES (
    NEW.id,
    opted_in,
    CASE WHEN policy_version IS NULL THEN 'default' ELSE 'sign_up' END,
    CASE WHEN opted_in THEN policy_version ELSE NULL END,
    policy_version
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_user_preferences_for_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_create_user_preferences ON auth.users;
CREATE TRIGGER trg_create_user_preferences
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_user_preferences_for_new_user();

-- Usuarios que ya existían: no suscritos.
INSERT INTO public.user_preferences (user_id, update_emails_opt_in, update_emails_source)
SELECT u.id, false, 'backfill'
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

COMMIT;
