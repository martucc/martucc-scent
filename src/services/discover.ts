// "Il tuo prossimo profumo": proposte concrete dal catalogo, ognuna con i suoi motivi.
//
// Tre fonti, poi un punteggio unico:
//  1. Simili ai tuoi preferiti: i "ricorda" della community dei profumi che hai votato meglio (0 chiamate, già in memoria).
//  2. Il tuo DNA: profumi ben votati che hanno le note che tornano di più nei tuoi preferiti (1 chiamata).
//  3. La stagione scoperta: il consiglio "next bottle" di ScentRev, che punta dove la collezione è più debole (1 chiamata).
// Dei migliori 8 si scarica la scheda completa (8 chiamate) per controllare voto, genere e note in comune.
import type { Perfume, Suggestion, WishItem } from '../domain/types'
import { noteIt } from '../domain/italian'
import { SEASON_IT, stars } from '../domain/catalogProfile'
import { getProfile, recommendNext, searchFiltered, type CatalogProfile } from './scentrev'
import { findPhoto } from './photos'

interface Cand {
  slug: string
  name: string
  score: number
  likes: string[]
  dna: boolean
  season?: string
}

const norm = (n: string) => n.trim().toLowerCase()
const tokensOf = (s: string) => s.toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((t) => t.length > 2 && !['pour', 'homme', 'parfum', 'eau', 'the'].includes(t))
const sharedTokens = (a: string[], b: string[]) => a.filter((t) => b.includes(t)).length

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

function weakestSeason(perfumes: Perfume[]): { key: 'spring' | 'summer' | 'fall' | 'winter'; count: number } {
  const keys = ['spring', 'summer', 'fall', 'winter'] as const
  const counts = keys.map((k) => ({ key: k, count: perfumes.filter((p) => p.seasons.includes(SEASON_IT[k])).length }))
  return counts.sort((a, b) => a.count - b.count)[0]
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`)

export async function computeSuggestions(
  apiKey: string,
  perfumes: Perfume[],
  wishlist: WishItem[],
  audience: 'uomo' | 'donna' | 'tutti',
  onProgress?: (text: string) => void,
): Promise<{ summary: string; items: Suggestion[] }> {
  const owned = perfumes.filter((p) => p.catalog).map((p) => p.catalog!.slug)
  const skip = new Set([...owned, ...wishlist.map((w) => w.slug)])
  const loved = lovedPerfumes(perfumes)
  const notes = tasteNotes(loved)
  const gender = audience === 'uomo' ? 'male' : audience === 'donna' ? 'female' : undefined
  const cands = new Map<string, Cand>()
  const add = (slug: string, name: string, pts: number, f: (c: Cand) => void) => {
    if (skip.has(slug)) return
    const c = cands.get(slug) ?? { slug, name, score: 0, likes: [], dna: false }
    c.score += pts
    f(c)
    cands.set(slug, c)
  }

  // 1) simili ai preferiti
  for (const p of loved)
    for (const r of p.catalog!.profile.remindsOf.slice(0, 8))
      add(r.slug, r.name, 30 * r.ratio, (c) => !c.likes.includes(p.name) && c.likes.push(p.name))

  // 2) DNA delle note
  if (notes.length >= 2) {
    onProgress?.('Cerco profumi con le tue note preferite…')
    const hits = await searchFiltered(apiKey, { notes: notes.slice(0, 2), gender, exclude: owned.slice(0, 40), minVotes: 500 }).catch(() => [])
    hits.forEach((h, i) => add(h.slug, h.name, 26 - i, (c) => (c.dna = true)))
  }

  // 3) stagione scoperta
  const weak = weakestSeason(perfumes.filter((p) => p.status === 'posseduto'))
  onProgress?.('Guardo dove la collezione è più scoperta…')
  const rec = await recommendNext(apiKey, owned, gender === 'female' ? 'female' : gender === 'male' ? 'male' : undefined).catch(() => ({ summary: '', picks: [] }))
  rec.picks.forEach((h, i) => add(h.slug, h.name, 24 - i * 2, (c) => (c.season = SEASON_IT[weak.key])))

  // 4) rosa equilibrata: 3 simili, 3 dal DNA, 2 per la stagione, poi schede complete
  const all = [...cands.values()]
  const byScore = (xs: Cand[]) => xs.sort((a, b) => b.score - a.score)
  const pickN = (xs: Cand[], n: number, taken: Set<string>) => byScore(xs.filter((c) => !taken.has(c.slug))).slice(0, n)
  const taken = new Set<string>()
  const top: Cand[] = []
  for (const [filter, n] of [
    [(c: Cand) => c.likes.length > 0, 3],
    [(c: Cand) => c.dna, 3],
    [(c: Cand) => !!c.season, 2],
  ] as const) {
    for (const c of pickN(all.filter(filter), n, taken)) {
      taken.add(c.slug)
      top.push(c)
    }
  }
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
    const theirNotes = [...prof.notes.top, ...prof.notes.heart, ...prof.notes.base].map(norm)
    const shared = notes.slice(0, 8).filter((n) => theirNotes.includes(norm(n))).slice(0, 3)
    const sameLine = ownedNames.find((t) => sharedTokens(t, tokensOf(prof.name || c.name)) >= 2)
    const reasons: string[] = []
    if (c.likes.length) reasons.push(`Ricorda ${list(c.likes.slice(0, 2))}`)
    if (shared.length) reasons.push(`Note che ami: ${list(shared.map((n) => noteIt(n).toLowerCase()))}`)
    if (c.season) reasons.push(`Pensato per ${c.season === 'estate' ? "l'estate" : c.season === 'inverno' ? "l'inverno" : c.season === 'autunno' ? "l'autunno" : 'la primavera'}, la tua stagione più scoperta`)
    const st = stars(prof.rating)
    if (st != null) reasons.push(`${st.toLocaleString('it-IT')}★ su ${votes.toLocaleString('it-IT')} voti`)
    const score = c.score + (prof.rating ?? 0.7) * 40 + shared.length * 6 + Math.log10(votes) * 4 - (sameLine ? 25 : 0)
    out.push({
      slug: c.slug,
      name: prof.name || c.name,
      brand: prof.brand,
      score: Math.round(score),
      reasons,
      kind: c.likes.length ? 'simile' : c.dna ? 'dna' : 'stagione',
      profile: prof,
    })
  }
  out.sort((a, b) => b.score - a.score)
  // al massimo 3 per tipo, 6 in tutto
  const items: Suggestion[] = []
  for (const it of out) if (items.length < 6 && items.filter((x) => x.kind === it.kind).length < 3) items.push(it)
  for (const it of items) {
    const img = (await findPhoto(it.name, it.brand))?.url
    if (img) it.image = img
  }
  const summary = notes.length
    ? `Il tuo DNA: ${list(notes.slice(0, 3).map((n) => noteIt(n).toLowerCase()))}. Stagione più scoperta: ${SEASON_IT[weak.key]}.`
    : `Stagione più scoperta: ${SEASON_IT[weak.key]}.`
  return { summary, items }
}
