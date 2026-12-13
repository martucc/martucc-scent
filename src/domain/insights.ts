import type { Family, Occasion, Perfume, Season } from './types'
import { isReal } from './stats'

/** Tutte le note della collezione, con i profumi che le contengono. */
export interface NoteCoverage {
  note: string
  perfumes: Perfume[]
  layers: ('top' | 'heart' | 'base')[]
}

export function noteCoverage(perfumes: Perfume[]): NoteCoverage[] {
  const map = new Map<string, NoteCoverage>()
  for (const p of perfumes.filter(isReal)) {
    for (const layer of ['top', 'heart', 'base'] as const) {
      for (const raw of p.notes[layer]) {
        const note = raw.trim().toLowerCase()
        if (!note) continue
        const entry = map.get(note) ?? { note, perfumes: [], layers: [] }
        if (!entry.perfumes.includes(p)) entry.perfumes.push(p)
        if (!entry.layers.includes(layer)) entry.layers.push(layer)
        map.set(note, entry)
      }
    }
  }
  return [...map.values()].sort((a, b) => b.perfumes.length - a.perfumes.length || a.note.localeCompare(b.note))
}

/**
 * CONSIGLI SUL PROSSIMO ACQUISTO (offline, a regole).
 * Confronta la collezione con sei "profili" di guardaroba olfattivo e propone quelli scoperti.
 */
export interface Archetype {
  id: string
  title: string
  families: Family[]
  seasons: Season[]
  occasions: Occasion[]
  /** Parole chiave per cercare offerte. */
  query: string
  /** Ricerca nel catalogo ScentRev (in inglese, come il catalogo). */
  catalogQuery: string
}

export const ARCHETYPES: Archetype[] = [
  { id: 'fresco', title: 'Fresco agrumato o acquatico', families: ['agrumata', 'acquatica', 'fresca'], seasons: ['estate', 'primavera'], occasions: ['palestra', 'università', 'viaggio'], query: 'profumo uomo agrumato fresco', catalogQuery: 'fresh citrus' },
  { id: 'aromatico', title: 'Aromatico pulito da ufficio', families: ['aromatica', 'fougère'], seasons: ['primavera', 'autunno'], occasions: ['lavoro', 'università'], query: 'profumo uomo aromatico fougère', catalogQuery: 'aromatic fougere' },
  { id: 'legnoso', title: 'Legnoso elegante', families: ['legnosa', 'chypre'], seasons: ['autunno', 'inverno'], occasions: ['lavoro', 'sera'], query: 'profumo uomo legnoso elegante', catalogQuery: 'woody' },
  { id: 'ambrato', title: 'Ambrato o gourmand da sera', families: ['ambrata', 'gourmand'], seasons: ['autunno', 'inverno'], occasions: ['sera', 'appuntamento'], query: 'profumo uomo ambrato vaniglia sera', catalogQuery: 'amber vanilla' },
  { id: 'speziato', title: 'Speziato o cuoio di carattere', families: ['speziata', 'cuoio'], seasons: ['inverno'], occasions: ['sera'], query: 'profumo uomo speziato cuoio', catalogQuery: 'leather spicy' },
  { id: 'floreale', title: 'Floreale luminoso', families: ['floreale'], seasons: ['primavera'], occasions: ['appuntamento', 'università'], query: 'profumo uomo iris floreale', catalogQuery: 'iris' },
]

export interface PurchaseSuggestion {
  archetype: Archetype
  owned: number
  priority: number
  reasons: string[]
}

export function purchaseSuggestions(perfumes: Perfume[]): PurchaseSuggestion[] {
  // Contano anche i profumi in arrivo: non ha senso consigliare un doppione di ciò che sta arrivando.
  const pool = perfumes.filter((p) => isReal(p) && (p.status === 'posseduto' || p.status === 'in_arrivo'))
  const seasonCount = (s: Season) => pool.filter((p) => p.seasons.includes(s)).length
  const occCount = (o: Occasion) => pool.filter((p) => p.occasions.includes(o)).length

  return ARCHETYPES.map((a) => {
    const owned = pool.filter((p) => a.families.includes(p.families[0])).length
    const reasons: string[] = []
    let priority = owned === 0 ? 10 : owned === 1 ? 4 : 0
    if (owned === 0) reasons.push('Nessun profilo così nella collezione')
    else reasons.push(`Ne hai ${owned}`)
    for (const s of a.seasons) {
      const n = seasonCount(s)
      if (n <= 1) {
        priority += 3
        reasons.push(n === 0 ? `${cap(s)} scoperta` : `${cap(s)} coperta da un solo profumo`)
      }
    }
    for (const o of a.occasions) {
      const n = occCount(o)
      if (n === 0) {
        priority += 2
        reasons.push(`Niente per ${o}`)
      }
    }
    return { archetype: a, owned, priority, reasons }
  })
    .filter((s) => s.priority > 0)
    .sort((a, b) => b.priority - a.priority)
}

/** Link di ricerca prezzi. Si aprono nel browser: nessun server, nessun tracciamento. */
export function offerLinks(query: string) {
  const q = encodeURIComponent(query)
  return [
    { label: 'idealo', url: `https://www.idealo.it/prechcat.html?q=${q}` },
    { label: 'Notino', url: `https://www.notino.it/search.asp?exps=${q}` },
    { label: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` },
  ]
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
