-- Descripciones en listas compartidas y cambio de dueño de una lista.
--
-- 1. list_visible_products devuelve también la descripción. La RLS de products
--    no cambia: los miembros de una lista solo ven los productos que están en
--    ella, como hasta ahora veían su nombre y su precio.
--
-- 2. transfer_list_ownership: el dueño cede la lista a un miembro y pasa a ser
--    miembro. Es la única forma de hacerlo: la RLS de shopping_lists no deja
--    cambiar owner_id. Revoca los enlaces de invitación activos, para que quien
--    los creó no pueda dar acceso a una lista que ya no es suya.
--
-- Salir de una lista no necesita nada: list_shares_delete ya lo permite.
--
-- Aplicar como migración con nombre "list_ownership_transfer".
-- Idempotente.

BEGIN;

-- Cambiar las columnas que devuelve obliga a borrarla y crearla de nuevo.
DROP FUNCTION IF EXISTS public.list_visible_products(uuid);

CREATE FUNCTION public.list_visible_products(target_list_id uuid)
RETURNS TABLE(id uuid, title text, current_price numeric, description text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p.id, p.title, p.current_price, p.description
  FROM public.products p
  WHERE public.user_can_access_list(target_list_id)
    AND EXISTS (
      SELECT 1
      FROM public.shopping_list_items sli
      WHERE sli.list_id = target_list_id
        AND sli.product_id = p.id
    )
  ORDER BY p.title;
$function$;

REVOKE ALL ON FUNCTION public.list_visible_products(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_visible_products(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_list_ownership(
  target_list_id uuid,
  new_owner_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  current_user_id text := public.requesting_user_id();
  current_owner_id text;
BEGIN
  -- Bloqueada: dos cesiones a la vez no pueden dejar la lista a medias.
  SELECT sl.owner_id INTO current_owner_id
  FROM public.shopping_lists sl
  WHERE sl.id = target_list_id
  FOR UPDATE;

  -- El mismo error exista o no la lista, para no revelar cuáles existen.
  IF current_user_id IS NULL OR current_owner_id IS DISTINCT FROM current_user_id THEN
    RAISE EXCEPTION 'Solo el dueño puede ceder esta lista.' USING ERRCODE = '42501';
  END IF;

  -- De miembro a dueño. Si acaba de salir de la lista, no hay nada que ceder.
  DELETE FROM public.list_shares ls
  WHERE ls.list_id = target_list_id
    AND ls.user_id = new_owner_id
    AND ls.user_id <> current_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esa persona ya no es miembro de la lista.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.shopping_lists
  SET owner_id = new_owner_id, updated_at = now()
  WHERE id = target_list_id;

  INSERT INTO public.list_shares (list_id, user_id)
  VALUES (target_list_id, current_user_id)
  ON CONFLICT (list_id, user_id) DO NOTHING;

  UPDATE public.list_invite_links
  SET revoked_at = now()
  WHERE list_id = target_list_id
    AND revoked_at IS NULL;

  PERFORM public.record_user_activity(
    'list_owner_changed',
    target_list_id,
    NULL,
    NULL,
    NULL,
    new_owner_id,
    NULL,
    jsonb_build_object('owner_id', current_user_id),
    jsonb_build_object('owner_id', new_owner_id),
    '{}'::jsonb
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.transfer_list_ownership(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_list_ownership(uuid, text) TO authenticated;

COMMIT;
