import { ACCOUNT_DELETION_DAYS } from '@/src/features/legal/legalConfig'

const deletionDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Date on which a deletion requested at `requestedAt` is carried out. */
export function formatAccountDeletionDate(requestedAt: string) {
  const due = new Date(requestedAt)
  due.setDate(due.getDate() + ACCOUNT_DELETION_DAYS)
  return deletionDateFormatter.format(due)
}
