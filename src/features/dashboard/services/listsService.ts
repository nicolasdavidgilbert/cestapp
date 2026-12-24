import { getSupabaseClient } from '@/src/services/supabase'
import type { DashboardList, ListItem, ShoppingList, ShoppingListShare } from '@/src/features/dashboard/types'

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

/** With the id made on the device, so sending it twice does not create it twice. */
export function insertList({ id, name, owner_id }: ShoppingList) {
  return getSupabaseClient().from('shopping_lists').insert([{ id, name, owner_id }])
}

/** Items of a copied list. Those already there are left alone. */
export function insertListItems(items: ListItem[]) {
  return getSupabaseClient()
    .from('shopping_list_items')
    .upsert(
      items.map(({ id, list_id, product_id, quantity, checked, position }) => ({ id, list_id, product_id, quantity, checked, position })),
      { onConflict: 'id', ignoreDuplicates: true }
    )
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

/** A list with the same products, quantities and order, and nothing in the cart. */
export function copyList(source: Pick<ShoppingList, 'name'>, items: ListItem[], ownerId: string): { list: ShoppingList; items: ListItem[] } {
  const list = { id: crypto.randomUUID(), name: `${source.name} (copia)`, owner_id: ownerId }
  const now = new Date().toISOString()
  return {
    list,
    items: [...items].sort(compareListItems).map(({ product_id, quantity, product }, position) => ({
      id: crypto.randomUUID(),
      list_id: list.id,
      product_id,
      quantity,
      checked: false,
      position,
      created_at: now,
      product,
    })),
  }
}

/**
 * Manual order first; items without a position yet (just added, before the
 * server assigns one) go last, oldest first.
 */
export function compareListItems(a: ListItem, b: ListItem) {
  const positionA = a.position ?? Number.MAX_SAFE_INTEGER
  const positionB = b.position ?? Number.MAX_SAFE_INTEGER
  if (positionA !== positionB) return positionA - positionB
  return (a.created_at ?? '\uffff').localeCompare(b.created_at ?? '\uffff')
}
