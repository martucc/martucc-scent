import type { Family, Notes } from './types'

/**
 * IMPORTA DA FRAGRANTICA (testo incollato).
 *
 * L'utente apre la pagina del profumo su Fragrantica, copia il testo (o la descrizione)
 * e lo incolla nell'app. Qui lo leggiamo in locale: nessuna richiesta al sito,
 * nessuna copia automatica del database. Funziona con fragrantica.com (inglese)
 * e fragrantica.it (italiano).
 */

export interface ImportResult {
  brand?: string
  name?: string
  notes: Notes
  families: Family[]
  /** Accordi trovati così come scritti nella pagina. */
  accords: string[]
}

const ACCORD_TO_FAMILY: [RegExp, Family][] = [
  [/citrus|agrum/i, 'agrumata'],
  [/aquatic|marine|ozonic|acquatic|marin|ozon/i, 'acquatica'],
  [/fougere|fougère/i, 'fougère'],
  [/chypre/i, 'chypre'],
  [/leather|tobacco|smoky|cuoio|tabacc|affumicat/i, 'cuoio'],
  [/sweet|vanilla|gourmand|caramel|honey|cacao|coffee|chocolate|dolce|vanigli|miele|caffè|cioccolat|zuccher/i, 'gourmand'],
  [/amber|balsamic|ambrat|balsamic/i, 'ambrata'],
  [/spicy|speziat/i, 'speziata'],
  [/wood|oud|moss|earthy|legnos|muschi|terros/i, 'legnosa'],
  [/aromatic|lavender|herbal|aromatic|lavanda|erbac/i, 'aromatica'],
  [/floral|rose|iris|violet|tuberose|powdery|florea|rosa|viola|cipri/i, 'floreale'],
  [/fresh|green|fresc|verde/i, 'fresca'],
]

export function accordToFamily(accord: string): Family | null {
  for (const [re, f] of ACCORD_TO_FAMILY) if (re.test(accord)) return f
  return null
}

const HEADERS: { re: RegExp; key: 'top' | 'heart' | 'base' | 'all' | 'accords' }[] = [
  { re: /^(top notes|note di testa)$/i, key: 'top' },
  { re: /^(middle notes|heart notes|note di cuore)$/i, key: 'heart' },
  { re: /^(base notes|note di fondo|note di base)$/i, key: 'base' },
  { re: /^(fragrance notes|note olfattive|note)$/i, key: 'all' },
  { re: /^(main accords|accordi principali)$/i, key: 'accords' },
]

/** Righe che chiudono un elenco (voci di menu, valutazioni, ecc.). */
const STOP = /vote|vota|rating|valutazion|longevity|longevità|sillage|scia|reviews|recension|perfumer|profumier|gender|genere|price value|when to wear|quando indossar|similar|simili|reminds|ricorda/i

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const dedupe = (a: string[]) => [...new Set(a.map((x) => x.toLowerCase()))]

/** Divide "Lavender and Iris" / "lavanda e iris" / "a, b, c". */
function splitList(s: string): string[] {
  return s
    .split(/,|;|\band\b|\be\b|\bed\b/i)
    .map((x) => clean(x).replace(/\.$/, ''))
    .filter((x) => x && x.length <= 40)
}

export function parseFragrantica(text: string): ImportResult {
  const result: ImportResult = { notes: { top: [], heart: [], base: [] }, families: [], accords: [] }
  const flat = clean(text)

  // 1) Frase descrittiva (EN): "X by Y is a Amber Fougere fragrance for men. ... Top notes are A; middle notes are B and C; base notes are D."
  const en = flat.match(/([^.]{2,80}?) by ([^.]{2,60}?) is an? ([^.]{2,60}?) fragrance/i)
  if (en) {
    result.name = clean(en[1])
    result.brand = clean(en[2])
    result.accords.push(...en[3].split(/\s+/))
  }
  // (IT): "X di Y è un profumo Ambrato Fougère da uomo"
  const it = flat.match(/([^.]{2,80}?) di ([^.]{2,60}?) è una? (?:fragranza|profumo) ([^.]{2,60}?) (?:per|da) (?:uomo|donna|uomini|donne|entrambi)/i)
  if (!en && it) {
    result.name = clean(it[1])
    result.brand = clean(it[2])
    result.accords.push(...it[3].split(/\s+/))
  }

  const sentence = (re: RegExp) => {
    const m = flat.match(re)
    return m ? splitList(m[1]) : []
  }
  result.notes.top = sentence(/(?:top notes? (?:are|is)|le note di testa sono|la nota di testa è)\s+([^;.]+)/i)
  result.notes.heart = sentence(/(?:middle notes? (?:are|is)|heart notes? (?:are|is)|le note di cuore sono|la nota di cuore è)\s+([^;.]+)/i)
  result.notes.base = sentence(/(?:base notes? (?:are|is)|le note di (?:fondo|base) sono|la nota di (?:fondo|base) è)\s+([^;.]+)/i)

  // 2) Elenchi a righe (copiando la piramide): intestazione seguita da una nota per riga.
  const lines = text.split(/\r?\n/).map(clean).filter(Boolean)
  let current: (typeof HEADERS)[number]['key'] | null = null
  const lists: Record<string, string[]> = { top: [], heart: [], base: [], all: [], accords: [] }
  for (const line of lines) {
    const h = HEADERS.find((x) => x.re.test(line))
    if (h) {
      current = h.key
      continue
    }
    if (!current) continue
    if (STOP.test(line) || line.length > 40 || /[.!?]$/.test(line)) {
      current = null
      continue
    }
    if (/^\d+([.,]\d+)?%?$/.test(line)) continue // percentuali degli accordi
    lists[current].push(line)
  }
  if (lists.top.length) result.notes.top = lists.top
  if (lists.heart.length) result.notes.heart = lists.heart
  if (lists.base.length) result.notes.base = lists.base
  // Profumi senza piramide: tutte le note vanno nel cuore.
  if (!result.notes.top.length && !result.notes.heart.length && !result.notes.base.length && lists.all.length) {
    result.notes.heart = lists.all
  }
  if (lists.accords.length) result.accords = [...lists.accords, ...result.accords]

  result.notes = {
    top: dedupe(result.notes.top),
    heart: dedupe(result.notes.heart),
    base: dedupe(result.notes.base),
  }
  result.accords = dedupe(result.accords)
  const fams: Family[] = []
  for (const a of result.accords) {
    const f = accordToFamily(a)
    if (f && !fams.includes(f)) fams.push(f)
  }
  result.families = fams.slice(0, 3)
  return result
}

export function fragranticaSearchUrl(brand: string, name: string) {
  const q = encodeURIComponent(`${brand} ${name} site:fragrantica.it`)
  return `https://www.google.com/search?q=${q}`
}
