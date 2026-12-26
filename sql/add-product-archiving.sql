-- Archivar productos del catálogo.
--
-- Borrar un producto borraría en cascada sus artículos en todas las listas,
-- también en las compartidas, y su historial de precios. Archivado solo deja de
-- salir en el catálogo y al añadir productos: las listas que lo tienen siguen igual.
--
-- No se toca ninguna política ni permiso: products_update ya deja cambiar un
-- producto solo a quien lo creó, y la columna nueva hereda los permisos de la tabla.
-- NULL = en uso. La versión anterior de la app ignora la columna.
--
-- Aplicar como migración con nombre "product_archiving", antes de publicar la web.
-- Idempotente.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMENT ON COLUMN public.products.archived_at IS
  'Cuándo lo archivó su creador; NULL si está en uso.';
