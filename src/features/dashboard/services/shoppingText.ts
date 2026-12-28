import { normalizeText } from '@/src/utils/searchText'
import { isSameName, wordsOf } from '@/src/utils/productCategories'

export type ShoppingEntry = { title: string; quantity: number }

const NUMBER_WORDS: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }
const MAX_QUANTITY = 99
const MAX_TITLE = 120
/** "500 g de jamón" is one thing of that size, not five hundred. */
const MEASURE = /^(g|gr|grs|gramos?|kg|kgs|kilos?|l|litros?|ml|cl)\b/i
/** What WhatsApp puts before each message when several are copied. */
const CHAT_HEADER = /^\s*(\[[^\]\n]*\d[^\]\n]*\]|\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}[^-\n]*-)\s*[^:\n]{1,40}:\s*/gm
const BULLET = /^\s*(?:[-*•·–☐☑✓✔]|\[[ x]?\]|\d+[.)])\s*/i

function parseEntry(text: string): ShoppingEntry | null {
  const clean = text.replace(BULLET, '').replace(BULLET, '').trim().replace(/[.\s]+$/, '')
  if (!clean) return null
  const before = clean.match(/^(\d{1,3}|\p{L}+)\s*(?:x\s+|\s)(.+)$/iu)
  const after = clean.match(/^(.+?)\s*(?:x\s?(\d{1,2})|\((\d{1,2})\))$/i)
  const number = before ? (NUMBER_WORDS[normalizeText(before[1])] ?? Number(before[1])) : NaN

  let title = clean
  let quantity = 1
  if (before && Number.isInteger(number) && number >= 1 && number <= MAX_QUANTITY && !MEASURE.test(before[2])) {
    title = before[2]
    quantity = number
  } else if (after) {
    title = after[1]
    quantity = Number(after[2] ?? after[3]) || 1
  }
  title = title.trim().slice(0, MAX_TITLE)
  return wordsOf(title).length > 0 ? { title: title.charAt(0).toUpperCase() + title.slice(1), quantity } : null
}

/**
 * Splits what someone writes, pastes or dictates into products: "leche, pan y
 * 2 tomates". `isKnown` keeps whole a product whose own name has an "y".
 */
export function parseShoppingText(text: string, isKnown: (title: string) => boolean = () => false): ShoppingEntry[] {
  const pieces = text
    .replace(CHAT_HEADER, '')
    // Not the comma of "1,5 litros".
    .split(/\n|;|,(?!\d)|(?<!\d),/)
    .flatMap((piece) => (isKnown(piece.trim()) ? [piece] : piece.split(/\s+y\s+/i)))

  const entries: ShoppingEntry[] = []
  for (const piece of pieces) {
    const entry = parseEntry(piece)
    if (!entry) continue
    const repeated = entries.find((known) => isSameName(known.title, entry.title))
    if (repeated) repeated.quantity = Math.min(MAX_QUANTITY, repeated.quantity + entry.quantity)
    else entries.push(entry)
  }
  return entries
}

export function hasSeveralEntries(text: string) {
  return /[\n;]|,(?!\d)/.test(text)
}
