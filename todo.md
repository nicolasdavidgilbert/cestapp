  # Familias, catálogo compartido y edición familiar de precios

  ## Resumen

  - Cada usuario tendrá una familia inicial permanente llamada inicialmente «Mi familia», será su propietario y podrá renombrarla e invitar personas.
  - Un usuario podrá pertenecer a varias familias y crear familias adicionales.
  - Listas, productos, precios e historiales pertenecerán siempre a una única familia.
  - Todos los miembros podrán gestionar el contenido familiar; solo el propietario podrá gestionar la familia y sus miembros.
  - La compartición directa de listas desaparecerá. La colaboración se realizará exclusivamente mediante familias.

  ## Cambios de datos, seguridad y APIs

  - Crear families, family_members y family_invitations, con propietario único, membresías sin roles adicionales e invitaciones revocables.
  - Añadir family_id obligatorio a productos, listas, elementos e historial de precios. Mantener created_by/owner_id únicamente como autoría para auditoría.
  - Impedir relaciones cruzadas: una lista solo podrá contener productos de su misma familia.
  - Migrar cada usuario existente a su familia inicial y asignarle sus productos y listas actuales.
  - Ejecutar una inicialización idempotente al entrar en la app para usuarios nuevos, sin añadir triggers a auth.users ni alterar el flujo de autenticación.
  - Sustituir las políticas actuales por RLS familiar:
      - Los miembros pueden leer y gestionar listas, productos, cantidades, estados y precios.
      - Solo el propietario puede renombrar, invitar, expulsar o borrar la familia.
      - Nadie ajeno a la familia puede consultar ni modificar sus productos.
      - family_id, autoría y propiedad no podrán manipularse desde el cliente.

  - Encapsular las operaciones sensibles en RPC atómicas: crear familia, invitar, aceptar/revocar invitaciones, abandonar, expulsar, transferir propiedad, borrar familia y cambiar precio.
  - El cambio de precio validará un número no negativo, actualizará current_price e insertará price_history en una sola transacción. No permitirá quitar el precio desde este flujo ni
    generará historial ante un cambio sin valor efectivo.

  - Añadir tipos públicos Family, FamilyMember, FamilyInvitation y ActiveFamilyContext; los servicios de listas y productos recibirán siempre familyId.
  - Introducir canales family:<id> para contenido y user:<id>:families para membresías/invitaciones. Mantener list:<id> para el detalle de una cesta y retirar user:<id>:lists.
  - Conservar la auditoría fuera de los borrados en cascada, incluyendo family_id, nombre familiar y datos anteriores. Mientras exista la familia será visible según las reglas actuales;
    después de borrarla quedará accesible solo para administración.

  ## Experiencia de usuario y reglas

  - Añadir un selector global de familia al área autenticada. La selección se guardará por usuario, se validará al cargar y formará parte de todas las claves de caché.
  - Primera entrada: activar la familia inicial. Crear o aceptar una familia: activar esa familia. Si se revoca la membresía activa: limpiar sus datos locales y volver a la familia
    inicial.

  - Añadir /families para crear, renombrar y borrar familias, consultar miembros, invitar, expulsar, abandonar y revocar enlaces. Se accederá desde el selector sin sobrecargar la
    navegación inferior.

  - Email registrado: incorporarlo inmediatamente como miembro. Email no registrado: crear una invitación de un solo uso ligada al email y un enlace para compartir manualmente.
  - Enlace genérico: permitir elegir un solo uso o reutilizable, con caducidad de 1, 7 o 30 días. La aceptación exige autenticación; una invitación ligada a email exige coincidencia
    normalizada.

  - La familia inicial no se puede transferir, abandonar ni borrar.
  - Al abandonar una familia adicional, la propiedad pasará al miembro restante más antiguo. Si no queda ninguno, se exigirá borrarla explícitamente.
  - Borrar una familia adicional requerirá escribir o confirmar su nombre y eliminará todo su contenido operativo; los eventos y copias de auditoría permanecerán.
  - El contenido de una persona expulsada permanecerá en la familia, conservando su autoría histórica.
  - No se podrán mover ni copiar productos o listas entre familias en esta versión.
  - En una cesta, mantener pulsado aproximadamente 500 ms sobre un producto abrirá el editor de precio familiar. Se cancelará al desplazar el dedo y tendrá alternativa accesible mediante
    botón/teclado. Estará disponible para cualquier miembro y el resultado se propagará a catálogo y listas mediante tiempo real.

  ## Migración y retirada de la compartición directa

  - Hacer copia de seguridad y ejecutar primero una migración aditiva: tablas familiares, backfill, restricciones, índices, funciones, auditoría y políticas.
  - Verificar antes del despliegue que list_shares y list_invite_links siguen vacías. Si apareciesen registros, abortar la retirada para evitar convertir silenciosamente una lista
    compartida en acceso a toda una familia.

  - Desplegar después el frontend familiar y validar sesiones, selector, cachés y tiempo real.
  - Desactivar la creación y aceptación de comparticiones directas, retirar su interfaz y mostrar un aviso de enlace obsoleto para invitaciones antiguas.
  - Tras la verificación funcional, eliminar las tablas, funciones, políticas y canales heredados de compartición directa mediante una segunda migración.

  ## Pruebas y aceptación

  - Añadir Vitest, Testing Library y jsdom con pnpm para probar selector familiar, cambio de caché, invitaciones, expulsión, fallback a familia inicial y pulsación larga sin activación
    durante scroll.

  - Añadir pruebas SQL transaccionales para RLS y RPC: aislamiento entre familias, permisos miembro/propietario, invitaciones, email ligado, caducidad, revocación, transferencia y borrado
    con auditoría persistente.

  - Comprobar que el cambio de precio crea exactamente una entrada histórica y se refleja en todas las listas de la familia, pero nunca en otra familia.
  - Probar con al menos tres cuentas: propietario, miembro y usuario externo; cubrir pertenencia simultánea a varias familias y retirada de acceso en tiempo real.
  - Ejecutar pnpm lint, pruebas, comprobación TypeScript y pnpm build, además de revisar metadatos, políticas, logs y asesor de seguridad de InsForge.
  - Validar web y APK: reinicio de sesión, persistencia de familia activa, regreso seguro a la familia inicial y ausencia de dobles suscripciones.

  ## Supuestos fijados

  - Los nombres se recortan, admiten duplicados y tendrán una longitud máxima razonable; la identidad real siempre será el UUID.
  - No habrá límite artificial de familias o miembros en esta primera versión.
  - Solo existen los roles propietario y miembro.
  - Los productos pueden seguir creándose inicialmente sin precio, pero el editor por pulsación larga solo acepta un importe numérico no negativo.
  - El envío real de correos queda fuera de esta versión porque el correo saliente de InsForge está desactivado.
