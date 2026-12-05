import { ImageResponse } from 'next/og'
import { OG_IMAGE_ALT } from '@/src/features/seo/pageMetadata'

export const alt = OG_IMAGE_ALT
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Imagen que muestran WhatsApp, Telegram, X, etc. al compartir un enlace.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px 96px',
          background: 'linear-gradient(135deg, #1f5c33 0%, #2d7a44 60%, #3f9a5a 100%)',
          color: '#ffffff',
        }}
      >
        <div style={{ display: 'flex', fontSize: 132, fontWeight: 800, letterSpacing: -4 }}>
          Cesta<span style={{ color: '#facc15' }}>++</span>
        </div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 52, fontWeight: 700, lineHeight: 1.15 }}>
          Lista de la compra compartida y control de precios
        </div>
        <div style={{ display: 'flex', marginTop: 40, fontSize: 32, opacity: 0.85 }}>
          Gratis · Web y Android · cestapp.nicogilbert.es
        </div>
      </div>
    ),
    size,
  )
}
