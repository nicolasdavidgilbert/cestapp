import type { Metadata } from 'next'
import HomePage from '@/src/features/auth/containers/HomePageContainer'
import { SERVICE_URL } from '@/src/features/legal/legalConfig'
import { HOME_DESCRIPTION, SITE_NAME, pageMetadata } from '@/src/features/seo/pageMetadata'

export const metadata: Metadata = pageMetadata({ description: HOME_DESCRIPTION, path: '/' })

// Dentro de la app (Android/Capacitor o PWA instalada) la portada no se muestra:
// se salta al panel antes de pintar nada. Se ejecuta al cargar el HTML; si
// llegas a "/" navegando dentro de la app, lo hace el efecto de HomePage.
const appRedirectScript = `(function(){try{var w=window,c=w.Capacitor,s=(w.matchMedia&&w.matchMedia('(display-mode: standalone)').matches)||w.navigator.standalone===true,n=c?(c.isNativePlatform?c.isNativePlatform():true):false;if(s||n){w.location.replace('/dashboard')}}catch(e){}})()`

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      // Nombre del sitio que muestra Google en los resultados.
      '@type': 'WebSite',
      '@id': `${SERVICE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ['Cesta Plus Plus', 'CestApp'],
      url: SERVICE_URL,
      inLanguage: 'es',
    },
    {
      '@type': 'WebApplication',
      '@id': `${SERVICE_URL}/#app`,
      name: SITE_NAME,
      url: SERVICE_URL,
      description: HOME_DESCRIPTION,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Web, Android',
      inLanguage: 'es',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    },
  ],
}

export default function Page() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: appRedirectScript }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }}
      />
      <HomePage />
    </>
  )
}
