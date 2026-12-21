-- Orden manual de productos dentro de cada lista y de las listas en el panel.
--
-- - public.shopping_list_items.position: orden de los productos de una lista,
--   común a todos sus miembros. Los productos existentes se numeran por fecha
--   de creación; los nuevos van al final (trigger). La auditoría de productos
--   no registra cambios de posición, así que reordenar no genera actividad.
-- - public.user_list_positions: orden de las listas en el panel, propio de
--   cada usuario (una lista compartida puede ir en un sitio distinto para cada
--   miembro). Clave = auth.users.id con ON DELETE CASCADE, así que
--   erase_user_account() también borra estas filas al eliminar la cuenta.
-- - Dos RPC reordenan en una sola llamada. Son SECURITY INVOKER: siguen
--   sujetas a RLS y, además, comprueban el acceso a cada lista.
--
-- Aplicar como migración con nombre "manual_ordering".
-- Idempotente: se puede volver a ejecutar sin duplicar objetos.

-- 1. Orden de los productos de una lista -----------------------------------

ALTER TABLE public.shopping_list_items
  ADD COLUMN IF NOT EXISTS position integer;

UPDATE public.shopping_list_items AS sli
SET position = numbered.rn
FROM (
  SELECT id, row_number() OVER (PARTITION BY list_id ORDER BY created_at, id) - 1 AS rn
  FROM public.shopping_list_items
) AS numbered
WHERE sli.id = numbered.id
  AND sli.position IS NULL;

CREATE INDEX IF NOT EXISTS shopping_list_items_list_position_idx
  ON public.shopping_list_items (list_id, position);

-- Los productos nuevos van al final de su lista.
CREATE OR REPLACE FUNCTION public.set_list_item_position()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.position IS NULL THEN
    SELECT coalesce(max(sli.position) + 1, 0)
    INTO NEW.position
    FROM public.shopping_list_items sli
    WHERE sli.list_id = NEW.list_id;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_set_list_item_position ON public.shopping_list_items;
CREATE TRIGGER trg_set_list_item_position
  BEFORE INSERT ON public.shopping_list_items
  FOR EACH ROW EXECUTE FUNCTION public.set_list_item_position();

-- Recibe los ids de los productos en su nuevo orden. Ids de otras listas o
-- inexistentes se ignoran.
CREATE OR REPLACE FUNCTION public.reorder_list_items(target_list_id uuid, ordered_item_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.user_can_access_list(target_list_id) THEN
    RAISE EXCEPTION 'No tienes acceso a esta lista.' USING ERRCODE = '42501';
  END IF;

  IF coalesce(array_length(ordered_item_ids, 1), 0) > 1000 THEN
    RAISE EXCEPTION 'Demasiados productos.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.shopping_list_items AS sli
  SET position = ordered.ord - 1
  FROM unnest(ordered_item_ids) WITH ORDINALITY AS ordered(id, ord)
  WHERE sli.id = ordered.id
    AND sli.list_id = target_list_id
    AND sli.position IS DISTINCT FROM ordered.ord - 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.reorder_list_items(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_list_items(uuid, uuid[]) TO authenticated;

-- 2. Orden de las listas en el panel, por usuario --------------------------

CREATE TABLE IF NOT EXISTS public.user_list_positions (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  list_id uuid NOT NULL REFERENCES public.shopping_lists (id) ON DELETE CASCADE,
  position integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, list_id)
);

CREATE INDEX IF NOT EXISTS user_list_positions_list_id_idx
  ON public.user_list_positions (list_id);

ALTER TABLE public.user_list_positions ENABLE ROW LEVEL SECURITY;

-- Supabase da todos los privilegios a los roles de la API por defecto: se
-- quitan todos (TRUNCATE se saltaría RLS) y solo se devuelve el DML.
REVOKE ALL ON public.user_list_positions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_list_positions TO authenticated;

DROP POLICY IF EXISTS user_list_positions_select ON public.user_list_positions;
DROP POLICY IF EXISTS user_list_positions_insert ON public.user_list_positions;
DROP POLICY IF EXISTS user_list_positions_update ON public.user_list_positions;
DROP POLICY IF EXISTS user_list_positions_delete ON public.user_list_positions;

-- Cada usuario solo ve y cambia sus filas, y solo de listas a las que tiene acceso.
CREATE POLICY user_list_positions_select ON public.user_list_positions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY user_list_positions_insert ON public.user_list_positions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.user_can_access_list(list_id));

CREATE POLICY user_list_positions_update ON public.user_list_positions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND public.user_can_access_list(list_id));

CREATE POLICY user_list_positions_delete ON public.user_list_positions
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Recibe los ids de las listas en su nuevo orden. Ignora las listas sin
-- acceso y borra las posiciones de listas que el usuario ya no ve (por
-- ejemplo, si dejó una lista compartida).
CREATE OR REPLACE FUNCTION public.reorder_user_lists(ordered_list_ids uuid[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesión no válida.' USING ERRCODE = '42501';
  END IF;

  IF coalesce(array_length(ordered_list_ids, 1), 0) > 500 THEN
    RAISE EXCEPTION 'Demasiadas listas.' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.user_list_positions ulp
  WHERE ulp.user_id = current_user_id
    AND NOT public.user_can_access_list(ulp.list_id);

  INSERT INTO public.user_list_positions (user_id, list_id, position, updated_at)
  SELECT DISTINCT ON (ordered.id) current_user_id, ordered.id, ordered.ord - 1, now()
  FROM unnest(ordered_list_ids) WITH ORDINALITY AS ordered(id, ord)
  WHERE public.user_can_access_list(ordered.id)
  ORDER BY ordered.id, ordered.ord
  ON CONFLICT (user_id, list_id)
  DO UPDATE SET position = EXCLUDED.position, updated_at = now();
END;
$function$;

REVOKE ALL ON FUNCTION public.reorder_user_lists(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_user_lists(uuid[]) TO authenticated;
