import { getSupabaseClient } from '@/src/services/supabase'
import type { DashboardList, ShoppingList, ShoppingListShare } from '@/src/features/dashboard/types'
import { publishUserListsChanged } from '@/src/features/dashboard/services/realtimeService'

export function fetchOwnLists(userId: string) {
  return getSupabaseClient()
    .from('shopping_lists')
    .select('*')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false })
}

export function fetchListShares(userId: string) {
  return getSupabaseClient()
    .from('list_shares')
    .select('*')
    .eq('user_id', userId)
}

export function fetchSharedLists(sharedIds: string[]) {
  return getSupabaseClient()
    .from('shopping_lists')
    .select('*')
    .in('id', sharedIds)
    .order('updated_at', { ascending: false })
}

/** The user's own order of the dashboard lists (RLS returns only their rows). */
export function fetchUserListPositions() {
  return getSupabaseClient().from('user_list_positions').select('list_id, position')
}

/** Saves the user's order of the dashboard lists (ids in their new order). */
export function reorderUserLists(orderedListIds: string[]) {
  return getSupabaseClient().rpc('reorder_user_lists', { ordered_list_ids: orderedListIds })
}

/**
 * Lists the user placed come in their order; lists without a place yet (new
 * or newly shared) go first, by name, so they are easy to find.
 */
export function sortDashboardLists(lists: DashboardList[], positions: Map<string, number>) {
  return [...lists].sort((a, b) => {
    const positionA = positions.get(a.id)
    const positionB = positions.get(b.id)
    if (positionA === undefined && positionB === undefined) return a.name.localeCompare(b.name, 'es')
    if (positionA === undefined) return -1
    if (positionB === undefined) return 1
    return positionA - positionB
  })
}

export function createShoppingList(name: string, ownerId: string) {
  return getSupabaseClient()
    .from('shopping_lists')
    .insert([{ name, owner_id: ownerId }])
    .select()
    .single()
}

export function mergeDashboardLists(ownLists: ShoppingList[], shares: ShoppingListShare[], sharedLists: ShoppingList[]) {
  const ownListIds = new Set(ownLists.map((list) => list.id))
  const sharedShares = shares.filter((share) => !ownListIds.has(share.list_id))
  const sharedListIds = new Set(sharedShares.map((share) => share.list_id))

  const mergedLists: DashboardList[] = [
    ...ownLists.map((list) => ({ ...list, access: 'owner' as const })),
    ...sharedLists
      .filter((list) => sharedListIds.has(list.id))
      .map((list) => ({ ...list, access: 'shared' as const, role: 'editor' })),
  ]

  mergedLists.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return mergedLists
}

export function reconcileLists(previous: DashboardList[], incoming: DashboardList[]) {
  const previousById = new Map(previous.map((item) => [item.id, item]))
  const reconciled = incoming.map((nextItem) => {
    const prevItem = previousById.get(nextItem.id)
    if (
      prevItem &&
      prevItem.name === nextItem.name &&
      prevItem.owner_id === nextItem.owner_id &&
      prevItem.access === nextItem.access &&
      prevItem.role === nextItem.role
    ) {
      return prevItem
    }

    return nextItem
  })

  const unchanged =
    reconciled.length === previous.length &&
    reconciled.every((item, index) => item === previous[index])

  return unchanged ? previous : reconciled
}

export function publishDashboardListEvent(userId: string, listId: string, action: string) {
  return publishUserListsChanged(userId, listId, action)
}

/**
 * Copies a list into a new list owned by `ownerId`, keeping the products,
 * quantities and order; nothing is in the cart. If the items cannot be
 * copied the new list is deleted again, so no half copy is left behind.
 */
export async function duplicateShoppingList(source: Pick<ShoppingList, 'id' | 'name'>, ownerId: string) {
  const supabase = getSupabaseClient()
  const { data: items, error: itemsError } = await supabase
    .from('shopping_list_items')
    .select('product_id, quantity, position, created_at')
    .eq('list_id', source.id)
  if (itemsError) return { data: null, error: itemsError }

  const { data: created, error: createError } = await createShoppingList(`${source.name} (copia)`, ownerId)
  if (createError || !created) return { data: null, error: createError }

  const ordered = [...(items ?? [])].sort(
    (a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER) || String(a.created_at).localeCompare(String(b.created_at))
  )
  if (ordered.length > 0) {
    const { error: insertError } = await supabase.from('shopping_list_items').insert(
      ordered.map((item, index) => ({
        list_id: created.id,
        product_id: item.product_id,
        quantity: item.quantity,
        checked: false,
        position: index,
      }))
    )
    if (insertError) {
      await supabase.from('shopping_lists').delete().eq('id', created.id)
      return { data: null, error: insertError }
    }
  }
  return { data: created as ShoppingList, error: null }
}
