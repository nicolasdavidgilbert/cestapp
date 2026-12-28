-- Tipo de producto corregido a mano y productos habituales.
--
-- 1. products.category: el tipo que elige quien creó el producto. NULL = lo
--    calcula la app a partir del nombre. Lo protege la RLS que ya existe: solo
--    su creador puede cambiarlo.
-- 2. list_visible_products devuelve también ese tipo, para que los demás
--    miembros de una lista vean el producto en el mismo grupo. Añadir una
--    columna al resultado obliga a borrar y crear la función; los permisos se
--    vuelven a dar iguales (solo authenticated y service_role).
-- 3. my_product_habits(): cuántos días y cada cuánto se han marcado como
--    comprados los productos de quien pregunta. Sale de la auditoría que ya
--    existe; no se guarda nada nuevo. Solo cuenta sus propios productos, y lo
--    que marcó esa persona o pasó en listas a las que tiene acceso ahora.
--
-- Aplicar como migración con nombre "product_category_and_habits".
-- Idempotente.

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_category_format;
ALTER TABLE public.products
  ADD CONSTRAINT products_category_format CHECK (category ~ '^[a-z-]{1,32}$');

COMMENT ON COLUMN public.products.category IS
  'Tipo elegido a mano por su creador; NULL si se calcula a partir del nombre.';

DROP FUNCTION IF EXISTS public.list_visible_products(uuid);
CREATE FUNCTION public.list_visible_products(target_list_id uuid)
RETURNS TABLE(id uuid, title text, current_price numeric, description text, category text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p.id, p.title, p.current_price, p.description, p.category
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
GRANT EXECUTE ON FUNCTION public.list_visible_products(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_product_habits()
RETURNS TABLE(product_id uuid, times integer, last_at timestamptz, every_days numeric)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH my_lists AS (
    SELECT l.id FROM public.shopping_lists l WHERE l.owner_id = public.requesting_user_id()
    UNION
    SELECT s.list_id FROM public.list_shares s WHERE s.user_id = public.requesting_user_id()
  ),
  -- Marcar, desmarcar y volver a marcar el mismo día es una sola compra.
  days AS (
    SELECT e.product_id, (e.created_at AT TIME ZONE 'Europe/Madrid')::date AS bought_on, max(e.created_at) AS bought_at
    FROM public.user_activity_events e
    JOIN public.products p ON p.id = e.product_id AND p.created_by = public.requesting_user_id()
    WHERE e.event_type = 'list_item_checked'
      AND e.created_at > now() - interval '1 year'
      AND (e.actor_user_id = public.requesting_user_id() OR e.list_id IN (SELECT my_lists.id FROM my_lists))
    GROUP BY 1, 2
  )
  SELECT d.product_id,
         count(*)::integer,
         max(d.bought_at),
         CASE WHEN count(*) >= 3 THEN round((max(d.bought_on) - min(d.bought_on))::numeric / (count(*) - 1), 1) END
  FROM days d
  GROUP BY d.product_id;
$function$;

REVOKE ALL ON FUNCTION public.my_product_habits() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_product_habits() TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
