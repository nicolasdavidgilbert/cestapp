import { memo, ViewTransition } from 'react'
import Link from 'next/link'
import type { DashboardListCardProps } from '@/src/features/dashboard/types'

const CARD_CLASS = 'relative block overflow-hidden rounded-4xl border border-border bg-muted/20 p-6 backdrop-blur-sm transition-all'
const SAVED_ICON = 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
const NOT_SAVED_ICON = 'M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636'

export const DashboardListCard = memo(function DashboardListCard({ list, saved, unavailable }: DashboardListCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-secondary/70">Lista de compra</p>
          {/* Slides to the title of the list's page. As wide as its text, so that it is not stretched. */}
          <ViewTransition name={`list-name-${list.id}`} share="list-name" default="none">
            <h3 className="w-fit text-xl font-bold text-foreground group-hover:text-secondary transition-colors">{list.name}</h3>
          </ViewTransition>
        </div>
        {list.access === 'owner' ? (
          <span className="rounded-full bg-secondary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-secondary ring-1 ring-secondary/20">
            Propia
          </span>
        ) : (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary ring-1 ring-primary/20">
            Compartida
          </span>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-sm text-muted-foreground group-hover:text-muted-foreground/80 transition-colors">
          {list.access === 'owner'
            ? 'Gestiona y compra en tiempo real'
            : `Editor (${list.role || 'colaborador'})`}
        </p>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted/40 text-foreground/30 group-hover:bg-secondary/20 group-hover:text-secondary transition-all">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </div>
      </div>

      <p className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${saved ? 'text-primary' : 'text-muted-foreground'}`}>
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d={saved ? SAVED_ICON : NOT_SAVED_ICON} />
        </svg>
        {saved ? 'Disponible sin conexión' : 'Solo con conexión'}
      </p>
    </>
  )

  if (unavailable) {
    return (
      <div aria-disabled="true" className={`${CARD_CLASS} cursor-not-allowed opacity-45 grayscale`}>
        {content}
      </div>
    )
  }

  return (
    <Link href={`/dashboard/${list.id}`} transitionTypes={['list-open']} className={`${CARD_CLASS} group hover:bg-muted/40 hover:-translate-y-1 active:scale-[0.98]`}>
      {content}
    </Link>
  )
})
