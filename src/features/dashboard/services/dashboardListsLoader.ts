import type { DashboardList, ShoppingList, ShoppingListShare } from '@/src/features/dashboard/types'
import type { CollectionLoadResult } from '@/src/types/collection'
import { fetchListShares, fetchOwnLists, fetchSharedLists, fetchUserListPositions, mergeDashboardLists, sortDashboardLists } from '@/src/features/dashboard/services/listsService'
import { isOfflineError } from '@/src/features/offline/services/connectivity'
import { downloadLists } from '@/src/features/offline/services/listDownloads'
import { applyPendingLists } from '@/src/features/offline/services/pendingOps'
import { allLocalOpsSince } from '@/src/features/offline/services/syncEngine'

/** The user's own and shared lists, in their order, also kept on the device. */
export async function loadDashboardLists(userId: string): Promise<CollectionLoadResult<DashboardList>> {
  const startedAt = Date.now()
  const { data: ownLists, error: ownError } = await fetchOwnLists(userId)

  if (ownError) {
    return { error: ownError }
  }

  const { data: shares, error: sharesError } = await fetchListShares(userId)
  const ownedLists = (ownLists || []).map((list) => ({ ...list, access: 'owner' as const }))

  if (sharesError) {
    if (isOfflineError(sharesError)) return { error: sharesError }
    return { data: ownedLists, error: sharesError }
  }

  const ownListIds = new Set((ownLists || []).map((list) => list.id))
  const sharedShares = (shares as ShoppingListShare[]).filter(
    (share) => !ownListIds.has(share.list_id)
  )

  let sharedLists: ShoppingList[] = []
  if (sharedShares.length > 0) {
    const sharedIds = Array.from(new Set(sharedShares.map((share) => share.list_id)))
    const { data, error: sharedError } = await fetchSharedLists(sharedIds)

    if (sharedError) {
      if (isOfflineError(sharedError)) return { error: sharedError }
      return {
        data: mergeDashboardLists(ownLists || [], (shares as ShoppingListShare[]) || [], []),
        error: sharedError,
      }
    } else {
      sharedLists = data || []
    }
  }

  const mergedLists = mergeDashboardLists(ownLists || [], (shares as ShoppingListShare[]) || [], sharedLists)

  // The user's own order. If it cannot be read the lists keep the default order.
  const { data: positionRows, error: positionsError } = await fetchUserListPositions()
  if (positionsError && isOfflineError(positionsError)) return { error: positionsError }
  const positions = new Map((positionRows || []).map((row) => [row.list_id as string, row.position as number]))

  // Changes not sent yet, or sent while this was loading, stay on top.
  const lists = applyPendingLists(sortDashboardLists(mergedLists, positions), allLocalOpsSince(startedAt))
  void downloadLists(userId, lists)
  return { data: lists }
}
