// "Il tuo prossimo profumo": tante ricerche diverse, ognuna con il suo criterio, e proposte sempre motivate.
//
// Ogni ricerca è una DiscoverQuery: una strategia personale (DNA, note che non hai, stagione scoperta)
// e/o dei filtri (stagione, occasione, stile, scia e durata minime).
// 1) Si raccolgono i candidati dal catalogo (2-4 chiamate).
// 2) Dei migliori 10 si scarica la scheda completa (10 chiamate) e si controllano voto, genere, scia, durata, stagione.
// 3) Ogni proposta porta i suoi motivi ("Ricorda X", "Accordo cuoio: non ce l'hai", "Scia enorme, durata eterna"…).
import type { Perfume, Suggestion, WishItem } from '../domain/types'
import { accordIt, noteIt } from '../domain/italian'
import { LEVEL_WORD, SEASON_IT, stars } from '../domain/catalogProfile'
import { getProfile, recommendNext, recommendOccasion, searchFiltered, type CatalogProfile, type FilteredQuery, type OccasionKey } from './scentrev'
import { findPhoto } from './photos'

export type SeasonKey = 'spring' | 'summer' | 'fall' | 'winter'
export type Level = 0 | 1 | 2 | 3

export interface DiscoverQuery {
  base?: 'dna' | 'nuove' | 'scoperta'
  season?: SeasonKey
  occasion?: OccasionKey
  style?: StyleId
  /** 0 qualsiasi, 1 media, 2 forte, 3 al massimo */
  sillage?: Level
  longevity?: Level
}

// ---------- vocabolario delle ricerche ----------

export type StyleId = 'fresco' | 'agrumato' | 'acquatico' | 'aromatico' | 'dolce' | 'vanigliato' | 'speziato' | 'legnoso' | 'scuro' | 'floreale'

/** accords: una ricerca per gruppo; match: almeno uno dei 3 accordi principali della scheda deve tornare. */
export const STYLES: { id: StyleId; label: string; accords: string[][]; match: RegExp }[] = [
  { id: 'fresco', label: 'Fresco', accords: [['citrus'], ['aquatic']], match: /^(citrus|aquatic|marine|ozonic|green|fresh|aromatic)$/ },
  { id: 'agrumato', label: 'Agrumato', accords: [['citrus']], match: /citrus/ },
  { id: 'acquatico', label: 'Acquatico', accords: [['aquatic']], match: /aquatic|marine|ozonic/ },
  { id: 'aromatico', label: 'Aromatico', accords: [['aromatic']], match: /aromatic|lavender|herbal/ },
  { id: 'dolce', label: 'Dolce', accords: [['sweet']], match: /sweet|vanilla|caramel|honey|chocolate|fruity/ },
  { id: 'vanigliato', label: 'Vanigliato', accords: [['vanilla']], match: /vanilla/ },
  { id: 'speziato', label: 'Speziato', accords: [['spicy']], match: /spicy|cinnamon/ },
  { id: 'legnoso', label: 'Legnoso', accords: [['woody']], match: /woody|cedar|sandal/ },
  { id: 'scuro', label: 'Cuoio e oud', accords: [['leather'], ['oud']], match: /leather|oud|smoky|tobacco/ },
  { id: 'floreale', label: 'Floreale', accords: [['floral']], match: /floral|rose|iris|violet|tuberose/ },
]

/** Accordi che aiutano a trovare più candidati per un'occasione (oltre alla shortlist del catalogo). */
const OCCASION_HINT: Record<string, { accords?: string[]; sillage?: 'moderate' | 'strong' }> = {
  date_night: { accords: ['amber'], sillage: 'moderate' },
  office: { accords: ['aromatic'] },
  signature: {},
  sport: { accords: ['citrus'] },
  cozy: { accords: ['vanilla'] },
}

export const OCCASIONS: { id: OccasionKey; label: string }[] = [
  { id: 'date_night', label: 'Serata fuori' },
  { id: 'office', label: 'Lavoro' },
  { id: 'signature', label: 'Tutti i giorni' },
  { id: 'sport', label: 'Sport' },
  { id: 'cozy', label: 'Relax' },
]

export const SEASONS: { id: SeasonKey; label: string }[] = [
  { id: 'spring', label: 'Primavera' },
  { id: 'summer', label: 'Estate' },
  { id: 'fall', label: 'Autunno' },
  { id: 'winter', label: 'Inverno' },
]

export const SILLAGE_STEPS = ['Qualsiasi', 'Media', 'Forte', 'Al massimo'] as const
export const LONGEVITY_STEPS = ['Qualsiasi', 'Media', 'Lunga', 'Al massimo'] as const
// "Al massimo" chiede al catalogo almeno "forte"/"lunga" e poi tiene solo i più potenti dalla scheda:
// con "enorme"/"eterna" il catalogo restituisce appena 2 profumi.
const SILLAGE_CAT = [undefined, 'moderate', 'strong', 'strong'] as const
const LONGEVITY_CAT = [undefined, 'moderate', 'long_lasting', 'long_lasting'] as const
/** Soglie sul punteggio 0-1 della scheda, per controllare anche i candidati che non arrivano dal filtro. */
const SILLAGE_MIN = [0, 0.5, 0.62, 0.7]
const LONGEVITY_MIN = [0, 0.55, 0.68, 0.76]
const LONGEVITY_WORD = (v?: number) => (v == null ? '—' : v >= 0.8 ? 'eterna' : v >= 0.68 ? 'lunga' : v >= 0.55 ? 'buona' : v >= 0.4 ? 'media' : 'breve')

/** Accordi "da scoprire": se nessuno dei tuoi profumi li ha, la ricerca "Note che non hai" li propone. */
const NEW_ACCORDS = ['leather', 'aquatic', 'tobacco', 'green', 'oud', 'citrus', 'smoky', 'rose', 'coffee', 'marine', 'fruity', 'herbal', 'white floral', 'salty']

export interface Preset {
  id: string
  title: string
  subtitle: string
  icon: string
  query: DiscoverQuery
}

export const PRESETS: Preset[] = [
  { id: 'dna', title: 'Il tuo DNA', subtitle: 'Simili a quelli che ami', icon: '🧬', query: { base: 'dna' } },
  { id: 'nuove', title: 'Note che non hai', subtitle: 'Accordi nuovi per te', icon: '🧭', query: { base: 'nuove' } },
  { id: 'fresco', title: 'Fresco', subtitle: 'Pulito, agrumato, leggero', icon: '🍋', query: { style: 'fresco' } },
  { id: 'dolce', title: 'Dolce', subtitle: 'Avvolgente e goloso', icon: '🍯', query: { style: 'dolce' } },
  { id: 'bestia', title: 'Scia e durata al massimo', subtitle: 'Si sentono tutto il giorno', icon: '💨', query: { sillage: 3, longevity: 3 } },
  { id: 'serata', title: 'Serata fuori', subtitle: 'Per farsi notare la sera', icon: '🌙', query: { occasion: 'date_night' } },
  { id: 'ufficio', title: 'Lavoro', subtitle: 'Eleganti, mai invadenti', icon: '💼', query: { occasion: 'office' } },
  { id: 'scuro', title: 'Cuoio e oud', subtitle: 'Scuri e intensi', icon: '🖤', query: { style: 'scuro' } },
  { id: 'scoperta', title: 'Dove sei scoperto', subtitle: 'La stagione che ti manca', icon: '🗓️', query: { base: 'scoperta' } },
]

/** Descrizione breve di una ricerca su misura, es. "Estate · Fresco · Scia forte". */
export function describeQuery(q: DiscoverQuery): string {
  const parts: string[] = []
  if (q.season) parts.push(SEASONS.find((s) => s.id === q.season)!.label)
  if (q.occasion) parts.push(OCCASIONS.find((o) => o.id === q.occasion)!.label)
  if (q.style) parts.push(STYLES.find((s) => s.id === q.style)!.label)
  if (q.sillage) parts.push(`Scia ${SILLAGE_STEPS[q.sillage].toLowerCase()}`)
  if (q.longevity) parts.push(`Durata ${LONGEVITY_STEPS[q.longevity].toLowerCase()}`)
  return parts.join(' · ') || 'Nessun filtro'
}

// ---------- gusti dalla collezione ----------

const norm = (n: string) => n.trim().toLowerCase()
const tokensOf = (s: string) => s.toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((t) => t.length > 2 && !['pour', 'homme', 'parfum', 'eau', 'the'].includes(t))
const sharedTokens = (a: string[], b: string[]) => a.filter((t) => b.includes(t)).length
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)
const SEASON_PHRASE: Record<SeasonKey, string> = { spring: 'la primavera', summer: "l'estate", fall: "l'autunno", winter: "l'inverno" }

/** Note che tornano di più nei profumi preferiti (pesate per voto). */
export function tasteNotes(loved: Perfume[]): string[] {
  const m = new Map<string, { label: string; w: number }>()
  for (const p of loved) {
    const w = p.rating != null ? Math.max(1, p.rating - 5) : 1
    const all = [...p.notes.top, ...p.notes.heart, ...p.notes.base]
    for (const n of new Set(all.map(norm))) {
      if (/notes$/.test(n)) continue // "woody notes", "oriental notes": troppo generiche
      const e = m.get(n) ?? { label: all.find((x) => norm(x) === n)!, w: 0 }
      e.w += w
      m.set(n, e)
    }
  }
  return [...m.values()].sort((a, b) => b.w - a.w).map((e) => e.label)
}

export function lovedPerfumes(perfumes: Perfume[]): Perfume[] {
  const linked = perfumes.filter((p) => p.catalog && p.status !== 'venduto')
  const rated = linked.filter((p) => (p.rating ?? 0) >= 8)
  if (rated.length >= 2) return rated
  // senza voti: i profumi più apprezzati dalla community tra i suoi
  return [...linked].sort((a, b) => (b.catalog!.profile.rating ?? 0) - (a.catalog!.profile.rating ?? 0)).slice(0, 6)
}

export function weakestSeason(perfumes: Perfume[]): SeasonKey {
  const keys: SeasonKey[] = ['spring', 'summer', 'fall', 'winter']
  const counts = keys.map((k) => ({ key: k, count: perfumes.filter((p) => p.seasons.includes(SEASON_IT[k])).length }))
  return counts.sort((a, b) => a.count - b.count)[0].key
}

/** Quanti dei tuoi profumi hanno davvero quell'accordo (almeno 30%). */
function accordCoverage(perfumes: Perfume[], accord: string): number {
  const a = accord.replace(/\s/g, '-')
  return perfumes.filter((p) => p.catalog?.profile.accords.some((x) => x.name.replace(/\s/g, '-').includes(a) && x.pct >= 30)).length
}

/** Gli accordi che ti mancano, nell'ordine in cui vale la pena provarli. */
export function missingAccords(perfumes: Perfume[], n = 3): string[] {
  const own = perfumes.filter((p) => p.catalog && p.status !== 'venduto')
  return NEW_ACCORDS.map((a, i) => ({ a, c: accordCoverage(own, a), i }))
    .sort((x, y) => x.c - y.c || x.i - y.i)
    .slice(0, n)
    .map((x) => x.a)
}

// ---------- motore ----------

interface Cand {
  slug: string
  name: string
  score: number
  why: string[]
  tag: string
}

export interface DiscoverResult {
  summary: string
  items: Suggestion[]
}

export async function runDiscovery(
  apiKey: string,
  query: DiscoverQuery,
  perfumes: Perfume[],
  wishlist: WishItem[],
  audience: 'uomo' | 'donna' | 'tutti',
  onProgress?: (text: string) => void,
): Promise<DiscoverResult> {
  const owned = perfumes.filter((p) => p.catalog).map((p) => p.catalog!.slug)
  const skip = new Set([...owned, ...wishlist.map((w) => w.slug)])
  const loved = lovedPerfumes(perfumes)
  const notes = tasteNotes(loved)
  const gender = audience === 'uomo' ? 'male' : audience === 'donna' ? 'female' : undefined
  const recGender = gender === 'male' || gender === 'female' ? gender : undefined
  const mine = perfumes.filter((p) => p.status === 'posseduto')
  const weak = weakestSeason(mine)
  const style = STYLES.find((s) => s.id === query.style)
  const sil = query.sillage ?? 0
  const lon = query.longevity ?? 0

  const cands = new Map<string, Cand>()
  const add = (slug: string, name: string, pts: number, tag: string, why?: string) => {
    if (skip.has(slug)) return
    const c = cands.get(slug) ?? { slug, name, score: 0, why: [], tag }
    c.score += pts
    if (why && !c.why.includes(why)) c.why.push(why)
    cands.set(slug, c)
  }
  const filters: FilteredQuery = {
    gender,
    exclude: owned.slice(0, 40),
    minVotes: 500,
    season: query.season,
    minSillage: SILLAGE_CAT[sil],
    minLongevity: LONGEVITY_CAT[lon],
  }
  const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[])

  // 1) candidati
  if (query.base === 'dna') {
    for (const p of loved)
      for (const r of p.catalog!.profile.remindsOf.slice(0, 8)) add(r.slug, r.name, 30 * r.ratio, `Ricorda ${p.name}`, `Ricorda ${p.name}`)
    if (notes.length >= 2) {
      onProgress?.('Cerco profumi con le tue note preferite…')
      const hits = await safe(searchFiltered(apiKey, { ...filters, notes: notes.slice(0, 2), accords: style?.accords[0] }))
      hits.forEach((h, i) => add(h.slug, h.name, 26 - i, 'Il tuo DNA'))
      if (notes.length >= 4) {
        const more = await safe(searchFiltered(apiKey, { ...filters, notes: [notes[0], notes[3]], accords: style?.accords[0] }))
        more.forEach((h, i) => add(h.slug, h.name, 22 - i, 'Il tuo DNA'))
      }
    }
  } else if (query.base === 'nuove') {
    const missing = missingAccords(perfumes)
    for (const a of missing) {
      onProgress?.(`Cerco profumi ${accordIt(a).toLowerCase()}…`)
      const cov = accordCoverage(mine, a)
      const why = cov === 0 ? `Accordo ${accordIt(a).toLowerCase()}: non ce l'ha nessuno dei tuoi profumi` : `Accordo ${accordIt(a).toLowerCase()}: ce l'ha solo ${cov === 1 ? 'uno' : cov} dei tuoi`
      const hits = await safe(searchFiltered(apiKey, { ...filters, accords: [a], minVotes: 1000 }))
      hits.slice(0, 5).forEach((h, i) => add(h.slug, h.name, 28 - i * 2, `Nuovo: ${accordIt(a).toLowerCase()}`, why))
    }
  } else if (query.base === 'scoperta') {
    onProgress?.('Guardo dove la collezione è più scoperta…')
    const why = `Pensato per ${SEASON_PHRASE[weak]}, la tua stagione più scoperta`
    const rec = await recommendNext(apiKey, owned, recGender, weak).catch(() => ({ summary: '', picks: [] }))
    rec.picks.forEach((h, i) => add(h.slug, h.name, 26 - i * 2, `Per ${SEASON_PHRASE[weak]}`, why))
    const hits = await safe(searchFiltered(apiKey, { ...filters, season: weak, sortBy: 'rating' }))
    hits.forEach((h, i) => add(h.slug, h.name, 22 - i, `Per ${SEASON_PHRASE[weak]}`, why))
  }

  if (query.occasion) {
    const occ = OCCASIONS.find((o) => o.id === query.occasion)!
    onProgress?.(`Cerco profumi per: ${occ.label.toLowerCase()}…`)
    const hits = await safe(recommendOccasion(apiKey, query.occasion, { owned, gender: recGender, season: query.season }))
    hits.forEach((h, i) => add(h.slug, h.name, 26 - i * 2, occ.label, `Adatto per: ${occ.label.toLowerCase()}`))
    const hint = OCCASION_HINT[query.occasion] ?? {}
    if (!style && (hint.accords || hint.sillage)) {
      const more = await safe(searchFiltered(apiKey, { ...filters, accords: hint.accords, minSillage: filters.minSillage ?? hint.sillage }))
      more.forEach((h, i) => add(h.slug, h.name, 20 - i, occ.label, `Adatto per: ${occ.label.toLowerCase()}`))
    }
  }

  if (!query.base && (style || query.season || sil || lon || !query.occasion)) {
    const sets = style?.accords ?? [undefined]
    for (const accords of sets) {
      onProgress?.('Cerco nel catalogo…')
      const hits = await safe(searchFiltered(apiKey, { ...filters, accords }))
      const tag = style?.label ?? (sil === 3 || lon === 3 ? 'Al massimo' : query.season ? `Per ${SEASON_PHRASE[query.season]}` : 'Su misura')
      hits.forEach((h, i) => add(h.slug, h.name, 26 - i * 1.5 + (query.occasion ? 0 : 2), tag))
      // "al massimo": anche i più potenti in assoluto per scia e per durata, separatamente
      if (sil === 3) {
        const more = await safe(searchFiltered(apiKey, { ...filters, accords, minSillage: 'enormous', minLongevity: lon ? 'long_lasting' : undefined }))
        more.forEach((h, i) => add(h.slug, h.name, 28 - i * 1.5, tag))
      }
      if (lon === 3) {
        const more = await safe(searchFiltered(apiKey, { ...filters, accords, minLongevity: 'eternal', minSillage: sil ? 'strong' : undefined }))
        more.forEach((h, i) => add(h.slug, h.name, 28 - i * 1.5, tag))
      }
    }
  }

  // 2) schede complete dei migliori (al massimo 12), poi controlli
  const top = [...cands.values()].sort((a, b) => b.score - a.score).slice(0, 12)
  const ownedNames = perfumes.map((p) => tokensOf(p.name))
  const out: Suggestion[] = []
  for (const [i, c] of top.entries()) {
    onProgress?.(`Controllo i candidati (${i + 1}/${top.length})…`)
    let prof: CatalogProfile
    try {
      prof = await getProfile(apiKey, c.slug)
    } catch {
      continue
    }
    if (gender === 'male' && (prof.gender ?? 0.5) < 0.35) continue
    if (gender === 'female' && (prof.gender ?? 0.5) > 0.65) continue
    const votes = prof.ratingVotes ?? 0
    if (votes < 300) continue // troppo pochi voti: dati poco affidabili
    if (sil && (prof.sillage ?? 0) < SILLAGE_MIN[sil]) continue
    if (lon && (prof.longevity ?? 0) < LONGEVITY_MIN[lon]) continue
    if (query.season && (prof.seasons[query.season] ?? 0) < 0.45) continue
    if (style && !prof.accords.slice(0, 3).some((a) => style.match.test(a.name.replace(/-/g, ' ').replace(/^(warm|fresh|soft) /, '')))) continue

    const theirNotes = [...prof.notes.top, ...prof.notes.heart, ...prof.notes.base].map(norm)
    const shared = notes.slice(0, 8).filter((n) => theirNotes.includes(norm(n))).slice(0, 3)
    const sameLine = ownedNames.find((t) => sharedTokens(t, tokensOf(prof.name || c.name)) >= 2)
    const reasons = [...c.why]
    const ricorda = c.why.filter((w) => w.startsWith('Ricorda '))
    if (ricorda.length > 1) {
      reasons.splice(0, reasons.length, `Ricorda ${list(ricorda.slice(0, 2).map((w) => w.slice(8)))}`, ...c.why.filter((w) => !w.startsWith('Ricorda ')))
    }
    if (query.base !== 'nuove' && shared.length) reasons.push(`Note che ami: ${list(shared.map((n) => noteIt(n).toLowerCase()))}`)
    if (query.base === 'nuove' && shared.length) reasons.push(`Con qualcosa di familiare: ${list(shared.slice(0, 2).map((n) => noteIt(n).toLowerCase()))}`)
    if (style) {
      const acc = prof.accords.slice(0, 3).map((a) => accordIt(a.name).toLowerCase())
      reasons.push(`Accordi principali: ${list(acc)}`)
    }
    if (sil || lon) reasons.push(`Scia ${LEVEL_WORD(prof.sillage)}, durata ${LONGEVITY_WORD(prof.longevity)}`)
    if (query.season) reasons.push(`Ottimo per ${SEASON_PHRASE[query.season]}`)
    const st = stars(prof.rating)
    if (st != null) reasons.push(`${st.toLocaleString('it-IT')}★ su ${votes.toLocaleString('it-IT')} voti`)

    const fit = (sil ? (prof.sillage ?? 0) * 20 : 0) + (lon ? (prof.longevity ?? 0) * 20 : 0) + (query.season ? (prof.seasons[query.season] ?? 0) * 15 : 0)
    const score = c.score + (prof.rating ?? 0.7) * 40 + (query.base === 'nuove' ? 0 : shared.length * 6) + Math.log10(votes) * 4 + fit - (sameLine ? 25 : 0)
    out.push({ slug: c.slug, name: prof.name || c.name, brand: prof.brand, score: Math.round(score), reasons, kind: c.tag, profile: prof })
  }
  out.sort((a, b) => b.score - a.score)

  // 3) varietà: al massimo 2 dalla stessa "etichetta" nelle ricerche con più fonti, poi foto
  const items: Suggestion[] = []
  const multi = new Set(out.map((o) => o.kind)).size > 2
  for (const it of out) if (items.length < 6 && (!multi || items.filter((x) => x.kind === it.kind).length < 2)) items.push(it)
  for (const it of out) if (items.length < 6 && !items.includes(it)) items.push(it)
  for (const it of items) {
    const img = (await findPhoto(it.name, it.brand))?.url
    if (img) it.image = img
  }

  let summary = ''
  if (query.base === 'dna') summary = notes.length ? `Le note che ami di più: ${list(notes.slice(0, 3).map((n) => noteIt(n).toLowerCase()))}.` : ''
  else if (query.base === 'nuove') summary = `Ti mancano: ${list(missingAccords(perfumes).map((a) => accordIt(a).toLowerCase()))}.`
  else if (query.base === 'scoperta') summary = `La stagione con meno profumi adatti è ${SEASON_IT[weak]}.`
  else summary = describeQuery(query)
  return { summary, items }
}
