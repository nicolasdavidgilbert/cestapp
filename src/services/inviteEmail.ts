import 'server-only'

const RESEND_URL = 'https://api.resend.com/emails'
const FROM = 'Cesta++ <no-reply@cestapp.nicogilbert.es>'
const SEND_TIMEOUT_MS = 8000

/** On one line and short: names are written by users and end up in a subject. */
function cleanName(value: string, max: number) {
  const text = value.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}

type InviteEmail = { to: string; senderName: string; senderEmail: string; listName: string; listUrl: string }

/** Tells someone they have been added to a list. False if it could not be sent. */
export async function sendInviteEmail({ to, senderName, senderEmail, listName, listUrl }: InviteEmail) {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    console.error('RESEND_API_KEY is not configured: invitation email not sent.')
    return false
  }

  const name = cleanName(senderName, 60)
  const sender = name && name !== senderEmail ? `${name} (${senderEmail})` : senderEmail
  const list = cleanName(listName, 80)
  const text = [
    `${sender} te ha invitado a colaborar en la lista «${list}» de Cesta++.`,
    'Ya puedes ver sus productos, marcarlos y añadir los tuyos:',
    listUrl,
    'Si no conoces a esta persona o no quieres participar, puedes salir de la lista desde la pestaña Gestión.',
  ]
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f4f4ef;font-family:Arial,Helvetica,sans-serif;color:#1d211b">
<div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:20px">
<p style="margin:0 0 20px;font-size:20px;font-weight:bold;color:#2d7a44">Cesta++</p>
<p style="margin:0 0 12px;font-size:16px;line-height:1.5"><strong>${escapeHtml(sender)}</strong> te ha invitado a colaborar en la lista <strong>«${escapeHtml(list)}»</strong>.</p>
<p style="margin:0 0 24px;font-size:15px;line-height:1.5">${text[1].replace(':', '.')}</p>
<p style="margin:0 0 28px"><a href="${escapeHtml(listUrl)}" style="display:inline-block;padding:14px 24px;background:#2d7a44;color:#ffffff;border-radius:14px;font-weight:bold;text-decoration:none">Abrir la lista</a></p>
<p style="margin:0;font-size:12px;line-height:1.5;color:#6b7166">${text[3]}</p>
</div></body></html>`

  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], subject: `Te han invitado a la lista «${list}»`, text: text.join('\n\n'), html }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    })
    // Without the answer's body: it could repeat the address in the logs.
    if (!response.ok) console.error('Invitation email refused.', response.status)
    return response.ok
  } catch (error) {
    console.error('Invitation email not sent.', error instanceof Error ? error.name : 'Unknown error')
    return false
  }
}
