import type { ReactNode } from 'react'
import { SiteFooter } from '@/src/components/organisms/SiteFooter'
import { SiteHeader } from '@/src/components/organisms/SiteHeader'
import { formatLegalDate } from '@/src/features/legal/legalConfig'

export type LegalSectionEntry = {
  id: string
  title: string
  content: ReactNode
}

type LegalDocumentProps = {
  title: string
  intro: ReactNode
  updatedOn: string
  summary?: ReactNode
  sections: LegalSectionEntry[]
}

/** Layout shared by the public legal pages (privacy and cookies). */
export function LegalDocument({ title, intro, updatedOn, summary, sections }: LegalDocumentProps) {
  return (
    <div className="relative min-h-safe-screen text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl px-4 pt-32 pb-24 sm:px-6">
        {/* Mobile: index always visible as a scrollable bar under the header */}
        <nav
          aria-label="Índice"
          className="sticky top-[calc(var(--safe-top)+5rem)] z-40 -mx-4 mb-8 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:hidden"
        >
          <ol className="flex gap-2 overflow-x-auto pb-1 text-xs whitespace-nowrap">
            {sections.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex rounded-full border border-border bg-muted/30 px-3 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid gap-12 lg:grid-cols-12">
          {/* Desktop: index fixed beside the text while scrolling */}
          <aside className="hidden lg:col-span-4 lg:block xl:col-span-3">
            <nav aria-label="Índice" className="sticky top-28 max-h-[calc(100svh-8rem)] space-y-3 overflow-y-auto">
              <p className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Índice</p>
              <ol className="space-y-2 text-sm">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {index + 1}. {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          <article className="space-y-10 lg:col-span-8 xl:col-span-9">
            <header className="space-y-3">
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
              <p className="text-sm text-muted-foreground">
                Última actualización: {formatLegalDate(updatedOn)}
              </p>
              <div className="max-w-3xl space-y-3 text-muted-foreground">{intro}</div>
            </header>

            {summary}

            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-40 space-y-4 lg:scroll-mt-28">
                <h2 className="text-2xl font-bold">
                  {index + 1}. {section.title}
                </h2>
                <div className="max-w-3xl space-y-4 text-sm [&_a]:font-semibold [&_a]:text-primary [&_a]:hover:underline [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 leading-relaxed text-muted-foreground sm:text-base">
                  {section.content}
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}

/** Two-column table used for the "información básica" summary and lists of providers. */
export function LegalTable({
  caption,
  headers,
  rows,
}: {
  caption?: string
  headers: string[]
  rows: ReactNode[][]
}) {
  return (
    <div className="overflow-x-auto rounded-3xl border border-border bg-card/70">
      <table className="w-full min-w-xl border-collapse text-left text-sm">
        {caption ? <caption className="px-5 pt-5 text-left text-base font-semibold text-foreground">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-border">
            {headers.map((header) => (
              <th key={header} scope="col" className="px-5 py-3 font-semibold text-foreground">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border/60 align-top last:border-b-0">
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row" className="px-5 py-3 font-semibold text-foreground">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex} className="px-5 py-3 text-muted-foreground">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Visible marker for data the owner still has to fill in. */
export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <mark className="rounded bg-destructive/15 px-1 font-semibold text-destructive">{children}</mark>
  )
}
