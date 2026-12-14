// Abbinamento di un profumo della collezione a una voce del catalogo ScentRev.
// Regola: stesso brand, tutte le parole del nome presenti, il meno possibile di parole in più.
// Se due candidati sono quasi pari (es. Dior Homme Intense 2007 / 2011 / 2025) decide Martucc.
import type { SearchHit } from '../services/scentrev'

export const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const tokens = (s: string) => slugify(s).split('-').filter(Boolean)

/** Parole "deboli": in più costano poco (es. "Pour Homme", anni, "Eau de Parfum"). */
const WEAK = new Set(['pour', 'homme', 'men', 'man', 'for', 'him', 'eau', 'de', 'edp', 'edt', 'by', 'the'])
const isYear = (t: string) => /^(19|20)\d\d$/.test(t)

export interface MatchCandidate {
  hit: SearchHit
  score: number
}

export type MatchResult =
  | { status: 'trovato'; hit: SearchHit; options: SearchHit[] }
  | { status: 'da_scegliere'; options: SearchHit[] }
  | { status: 'non_trovato'; options: SearchHit[] }

function brandMatches(brand: string, hit: SearchHit): boolean {
  const b = slugify(brand)
  if (!b) return true
  const first = b.split('-')[0]
  const hb = slugify(hit.brand ?? hit.brandSlug ?? '')
  return hit.slug.startsWith(b) || hit.slug.startsWith(first + '-') || (!!hb && (hb.includes(first) || b.includes(hb))) || hit.slug.includes(`-${b}-`)
}

export function matchScore(brand: string, name: string, hit: SearchHit): number {
  if (!brandMatches(brand, hit)) return 0
  const brandTok = new Set([...tokens(brand), ...tokens(hit.brand ?? ''), ...(hit.brandSlug ? tokens(hit.brandSlug) : [])])
  const want = tokens(name).filter((t) => !brandTok.has(t) && t !== 'by')
  const got = tokens(hit.name).filter((t) => !brandTok.has(t) && t !== 'by')
  if (!want.length) return 0
  const missing = want.filter((t) => !got.includes(t))
  if (missing.length) return 0
  const extra = got.filter((t) => !want.includes(t))
  let s = 100
  for (const t of extra) s -= WEAK.has(t) || isYear(t) ? 4 : 14
  // stesso ordine delle parole: piccolo bonus
  if (got.join('-').includes(want.join('-'))) s += 2
  return Math.max(0, Math.min(100, s))
}

export function pickMatch(brand: string, name: string, hits: SearchHit[]): MatchResult {
  const uniq = [...new Map(hits.map((h) => [h.slug, h])).values()]
  const scored = uniq
    .map((hit) => ({ hit, score: matchScore(brand, name, hit) }))
    .sort((a, b) => b.score - a.score)
  const good = scored.filter((c) => c.score >= 70)
  const sameBrand = uniq.filter((h) => brandMatches(brand, h))
  if (!good.length) return { status: sameBrand.length ? 'da_scegliere' : 'non_trovato', options: sameBrand.slice(0, 6) }
  const [best, second] = good
  if (second && best.score - second.score < 6) return { status: 'da_scegliere', options: good.slice(0, 6).map((c) => c.hit) }
  return { status: 'trovato', hit: best.hit, options: good.slice(0, 6).map((c) => c.hit) }
}
