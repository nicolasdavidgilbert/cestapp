-- Cambiar el precio de un producto mientras se compra.
--
-- La RLS de products solo deja editar un producto a quien lo creó, y así sigue:
-- no se toca ninguna política. Esta función es la única excepción y solo cambia
-- el precio. Pueden usarla quien creó el producto y los miembros de una lista,
-- para los productos que están en ella.
--
-- El precio es del producto, no de la lista: cambia en todas las listas que lo
-- usan y en el catálogo de quien lo creó. Cada cambio queda en price_history
-- (con su autor) y en la auditoría, por los triggers que ya existen.
-- Repetir la llamada con el mismo precio no hace nada.
--
-- Aplicar como migración con nombre "shared_product_price".
-- Idempotente.

CREATE OR REPLACE FUNCTION public.set_product_price(
  target_list_id uuid,
  target_product_id uuid,
  new_price numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  current_user_id text := public.requesting_user_id();
  product public.products%ROWTYPE;
  rounded_price numeric(10, 2);
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para cambiar precios.' USING ERRCODE = '42501';
  END IF;

  -- NaN es mayor que cualquier número en PostgreSQL, así que también queda fuera.
  IF new_price IS NULL OR new_price < 0 OR new_price > 99999.99 THEN
    RAISE EXCEPTION 'El precio no es válido.' USING ERRCODE = '22023';
  END IF;
  rounded_price := round(new_price, 2);

  SELECT * INTO product FROM public.products p WHERE p.id = target_product_id FOR UPDATE;

  -- El mismo error exista o no el producto, para no revelar cuáles existen.
  IF product.id IS NULL OR NOT (
    product.created_by = current_user_id
    OR (
      public.user_can_access_list(target_list_id)
      AND EXISTS (
        SELECT 1
        FROM public.shopping_list_items sli
        WHERE sli.list_id = target_list_id
          AND sli.product_id = target_product_id
      )
    )
  ) THEN
    RAISE EXCEPTION 'No puedes cambiar el precio de este producto.' USING ERRCODE = '42501';
  END IF;

  IF product.current_price IS NOT DISTINCT FROM rounded_price THEN
    RETURN;
  END IF;

  UPDATE public.products
  SET current_price = rounded_price, updated_at = now()
  WHERE id = target_product_id;

  INSERT INTO public.price_history (product_id, price, created_by)
  VALUES (target_product_id, rounded_price, current_user_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.set_product_price(uuid, uuid, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_product_price(uuid, uuid, numeric) TO authenticated;
