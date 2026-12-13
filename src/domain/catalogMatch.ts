import type { Level, Perfume, Season } from './types'
import type { CatalogItem } from '../services/scentrev'
import { accordToFamily } from './fragranticaImport'

/**
 * ABBINAMENTO AUTOMATICO profumo ↔ voce del catalogo.
 * Prudente: se c'è dubbio (varianti simili, brand diverso, due candidati alla pari)
 * non sceglie e segnala il profumo come "da controllare".
 */

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const tokens = (s: string) => norm(s).split(' ').filter(Boolean)

/** Parole che distinguono le varianti: se compaiono solo da una parte, è un'altra versione. */
const VARIANT = new Set([
  'intense', 'intensely', 'elixir', 'parfum', 'extrait', 'edt', 'edp', 'toilette', 'cologne', 'absolu', 'absolute',
  'sport', 'night', 'noir', 'black', 'red', 'blue', 'gold', 'silver', 'limited', 'edition', 'collector', 'collectors',
  'flower', 'paradise', 'garden', 'summer', 'winter', 'eau', 'fraiche', 'fresh', 'oud', 'le', 'only', 'not', 'brave',
])

export function matchScore(p: Perfume, item: CatalogItem): number {
  const brandP = norm(p.brand)
  const brandI = norm(item.brand)
  if (brandI && !(brandI.includes(brandP) || brandP.includes(brandI))) return 0

  const want = tokens(p.name)
  const got = tokens(item.name.replace(new RegExp(`^${item.brand}\\s+`, 'i'), ''))
  if (!want.length || !got.length) return 0
  const missing = want.filter((t) => !got.includes(t))
  if (missing.length) return 0
  const extra = got.filter((t) => !want.includes(t))
  const extraVariant = extra.filter((t) => VARIANT.has(t)).length
  let score = 100 - extra.length * 8 - extraVariant * 30

  if (!brandI) score -= 15
  return Math.max(0, score)
}

export interface MatchResult {
  item: CatalogItem | null
  reason?: string
}

export function pickMatch(p: Perfume, results: CatalogItem[]): MatchResult {
  const scored = results.map((item) => ({ item, s: matchScore(p, item) })).sort((a, b) => b.s - a.s)
  const [best, second] = scored
  if (!best || best.s < 60) return { item: null, reason: 'Nessun risultato abbastanza simile' }
  if (second && second.s >= best.s - 5 && norm(second.item.name) !== norm(best.item.name)) {
    return { item: null, reason: `Ambiguo tra "${best.item.name}" e "${second.item.name}"` }
  }
  return { item: best.item }
}

const SEASON_KEYS: Record<string, Season> = {
  spring: 'primavera', primavera: 'primavera',
  summer: 'estate', estate: 'estate',
  fall: 'autunno', autumn: 'autunno', autunno: 'autunno',
  winter: 'inverno', inverno: 'inverno',
}

const toLevel = (x: number): Level => (Math.min(5, Math.max(1, Math.round(1 + x * 4))) as Level)

/** Applica al profumo i dati del catalogo. Formato, ml, prezzo, voto e stato restano quelli di Martucc. */
export function applyCatalog(p: Perfume, full: CatalogItem): Perfume {
  const families = [] as Perfume['families']
  for (const a of [...full.accords].sort((x, y) => (y.strength ?? 0) - (x.strength ?? 0))) {
    const f = accordToFamily(a.name)
    if (f && !families.includes(f)) families.push(f)
  }
  const hasNotes = full.notes.top.length + full.notes.heart.length + full.notes.base.length > 0
  const seasons = full.seasonality
    ? Object.entries(full.seasonality)
        .filter(([, v]) => v >= 0.5)
        .map(([k]) => SEASON_KEYS[k])
        .filter((x, i, arr): x is Season => !!x && arr.indexOf(x) === i)
    : []
  const confirmed = hasNotes && families.length > 0
  return {
    ...p,
    notes: hasNotes ? full.notes : p.notes,
    families: families.length ? families.slice(0, 3) : p.families,
    seasons: seasons.length ? seasons : p.seasons,
    longevity: full.longevity != null ? toLevel(full.longevity) : p.longevity,
    projection: full.sillage != null ? toLevel(full.sillage) : p.projection,
    catalogId: full.id,
    image: p.image ?? full.image,
    profileEstimated: confirmed ? false : p.profileEstimated,
  }
}
