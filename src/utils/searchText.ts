/** For comparing what people type: no accents, capitals or extra spaces. */
export function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

/** Whether every word of the search is in one of the texts, in any order. */
export function matchesSearch(search: string, ...texts: (string | null | undefined)[]) {
  const content = normalizeText(texts.filter(Boolean).join(' '))
  return normalizeText(search).split(' ').every((word) => content.includes(word))
}

/** The product that already has this name; one in use before an archived one. */
export function findByTitle<T extends { title: string; archived_at?: string | null }>(products: T[], title: string): T | undefined {
  const wanted = normalizeText(title)
  if (!wanted) return undefined
  const same = products.filter((product) => normalizeText(product.title) === wanted)
  return same.find((product) => !product.archived_at) ?? same[0]
}
