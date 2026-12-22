import type { Metadata } from 'next'
import { SERVICE_URL } from '@/src/features/legal/legalConfig'
import { SITE_NAME, pageMetadata } from '@/src/features/seo/pageMetadata'
import { SiteFooter } from '@/src/components/organisms/SiteFooter'
import { SiteHeader } from '@/src/components/organisms/SiteHeader'
import {
  MIN_ANDROID_VERSION,
  androidReleases,
  type AndroidRelease,
  type AndroidReleaseStatus,
} from '@/src/features/releases/androidReleases'

export const metadata: Metadata = pageMetadata({
  title: 'Descargar la app para Android',
  description: 'Descarga gratis la app de Cesta++ para Android (APK) y consulta las novedades de cada versión.',
  path: '/descargas',
})

const statusStyles: Record<AndroidReleaseStatus, { label: string; className: string }> = {
  current: {
    label: 'Versión actual',
    className: 'bg-primary/10 text-primary ring-primary/30',
  },
  supported: {
    label: 'Funciona',
    className: 'bg-accent text-accent-foreground ring-border',
  },
  unsupported: {
    label: 'Ya no funciona',
    className: 'bg-destructive/10 text-destructive ring-destructive/30',
  },
}

const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatDate(isoDate: string) {
  return dateFormatter.format(new Date(`${isoDate}T00:00:00Z`))
}

function formatSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

function StatusBadge({ status }: { status: AndroidReleaseStatus }) {
  const style = statusStyles[status]
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ${style.className}`}>
      {style.label}
    </span>
  )
}

function DownloadButton({ release }: { release: AndroidRelease }) {
  if (!release.download) return null
  return (
    <a
      href={release.download.url}
      download={release.download.fileName}
      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:opacity-90 active:scale-95"
    >
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="size-5" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
      </svg>
      Descargar APK {release.versionName}
    </a>
  )
}

export default function DownloadsPage() {
  const current = androidReleases.find((release) => release.status === 'current')

  // Ficha de la app para buscadores: versión actual, descarga y precio.
  const structuredData = current && {
    '@context': 'https://schema.org',
    '@type': 'MobileApplication',
    name: SITE_NAME,
    operatingSystem: `Android (${MIN_ANDROID_VERSION} o superior)`,
    applicationCategory: 'LifestyleApplication',
    softwareVersion: current.versionName,
    datePublished: current.releasedOn,
    inLanguage: 'es',
    url: `${SERVICE_URL}/descargas`,
    ...(current.download
      ? { downloadUrl: current.download.url, fileSize: `${(current.download.sizeBytes / 1_000_000).toFixed(1)} MB` }
      : {}),
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  }

  return (
    <div className="relative min-h-safe-screen text-foreground">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
        />
      )}
      <SiteHeader accent="primary" />

      <main className="mx-auto w-full max-w-7xl space-y-12 px-4 pt-32 pb-24 sm:px-6">
        <section className="space-y-3">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Descarga Cesta++ para Android</h1>
          <p className="max-w-2xl text-muted-foreground">
            Cesta++ para Android se distribuye como APK. Aquí tienes la versión actual y el historial
            de cambios. También puedes usar Cesta++ desde el navegador sin instalar nada.
          </p>
        </section>

        {current?.download ? (
          <section className="space-y-6 rounded-4xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold">Cesta++ {current.versionName}</h2>
              <StatusBadge status={current.status} />
            </div>
            <p className="text-sm text-muted-foreground">
              Publicada el {formatDate(current.releasedOn)} · {formatSize(current.download.sizeBytes)} ·
              Requiere {MIN_ANDROID_VERSION} o superior
            </p>
            <DownloadButton release={current} />

            <div className="space-y-2 rounded-2xl bg-muted/50 p-5 text-sm">
              <h3 className="font-semibold">Cómo instalarla</h3>
              <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Descarga el archivo desde el móvil y ábrelo desde la notificación o desde Descargas.</li>
                <li>
                  Si Android avisa de «origen desconocido», pulsa <strong>Ajustes</strong> y activa
                  <strong> Permitir de esta fuente</strong>.
                </li>
                <li>Pulsa <strong>Instalar</strong> o <strong>Actualizar</strong>. Si ya tenías Cesta++, se instala encima sin perder tus datos.</li>
                <li>Abre la app e inicia sesión con tu cuenta de siempre.</li>
              </ol>
            </div>

            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-muted-foreground">
                Comprobar el archivo (SHA-256)
              </summary>
              <p className="mt-2 text-muted-foreground">
                Si quieres verificar que la descarga no se ha alterado, su huella SHA-256 debe ser:
              </p>
              <code className="mt-2 block break-all rounded-xl bg-muted/50 p-3 font-mono text-xs">
                {current.download.sha256}
              </code>
            </details>
          </section>
        ) : null}

        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Historial de versiones</h2>
          <ol className="space-y-4">
            {androidReleases.map((release) => (
              <li
                key={release.versionCode}
                className="space-y-4 rounded-3xl border border-border bg-card/70 p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-bold">Versión {release.versionName}</h3>
                    <StatusBadge status={release.status} />
                  </div>
                  <span className="text-sm text-muted-foreground">{formatDate(release.releasedOn)}</span>
                </div>

                {release.statusNote ? (
                  <p
                    className={
                      release.status === 'unsupported'
                        ? 'rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive'
                        : 'rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground'
                    }
                  >
                    {release.statusNote}
                  </p>
                ) : null}

                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {release.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
                  <span>
                    Código de versión {release.versionCode} · Servidor {release.server}
                  </span>
                  {release.download ? (
                    <a href={release.download.url} download={release.download.fileName} className="font-semibold text-primary hover:underline">
                      Descargar ({formatSize(release.download.sizeBytes)})
                    </a>
                  ) : (
                    <span>Sin descarga</span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
