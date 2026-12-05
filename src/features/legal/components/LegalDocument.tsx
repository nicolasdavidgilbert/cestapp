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
    <div className="relative min-h-screen text-foreground">
      <SiteHeader />

      <main className="mx-auto w-full max-w-7xl px-4 pt-32 pb-24 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-4 xl:col-span-3">
            <nav aria-label="Índice" className="space-y-3 lg:sticky lg:top-28">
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
              <section key={section.id} id={section.id} className="scroll-mt-28 space-y-4">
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
