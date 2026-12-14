// Trasforma la scheda del catalogo nei campi che usa l'app (famiglie, stagioni, livelli 1-5, occasioni, carattere).
import type { CatalogProfile } from '../services/scentrev'
import type { Family, Level, Occasion, Perfume, Season } from './types'
import { accordToFamily } from './fragranticaImport'
import { accordIt } from './italian'

export const SEASON_IT: Record<'spring' | 'summer' | 'fall' | 'winter', Season> = {
  spring: 'primavera',
  summer: 'estate',
  fall: 'autunno',
  winter: 'inverno',
}

/** 0-1 → 1-5 (0,69 → 4; 0,57 → 3). */
export const toLevel = (v: number): Level => Math.min(5, Math.max(1, Math.ceil(v * 5))) as Level

export function familiesFrom(profile: CatalogProfile): Family[] {
  const out: Family[] = []
  for (const a of [...profile.accords].sort((x, y) => y.pct - x.pct)) {
    const f = accordToFamily(a.name)
    if (f && !out.includes(f)) out.push(f)
  }
  return out.slice(0, 3)
}

export function seasonsFrom(profile: CatalogProfile): Season[] {
  return (Object.entries(profile.seasons) as [keyof typeof SEASON_IT, number][])
    .filter(([, v]) => v >= 0.5)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => SEASON_IT[k])
}

export function occasionsFrom(profile: CatalogProfile): Occasion[] {
  const night = profile.night ?? 0.5
  const loud = (profile.sillage ?? 0.5) >= 0.65
  const fresh = profile.accords.slice(0, 3).some((a) => /citrus|aquatic|marine|fresh|green|ozonic/i.test(a.name))
  const out: Occasion[] = []
  if (night <= 0.6 && !loud) out.push('lavoro', 'università')
  if (night >= 0.45) out.push('sera', 'appuntamento')
  if (fresh && !loud) out.push('palestra')
  if ((profile.longevity ?? 0) >= 0.55) out.push('viaggio')
  return out.length ? out : ['sera']
}

/** "Speziato caldo, vaniglia e lavanda" dai tre accordi principali. */
export function characterFrom(profile: CatalogProfile): string {
  const top = [...profile.accords].sort((a, b) => b.pct - a.pct).slice(0, 3).map((a) => accordIt(a.name).toLowerCase())
  if (!top.length) return ''
  const s = top.length > 1 ? `${top.slice(0, -1).join(', ')} e ${top.at(-1)}` : top[0]
  return s[0].toUpperCase() + s.slice(1)
}

export function applyProfile(p: Perfume, profile: CatalogProfile, how: 'trovato' | 'scelto'): Perfume {
  const families = familiesFrom(profile)
  const seasons = seasonsFrom(profile)
  const hasNotes = profile.notes.top.length + profile.notes.heart.length + profile.notes.base.length > 0
  return {
    ...p,
    catalog: { slug: profile.slug, how, profile, fetchedAt: new Date().toISOString() },
    match: undefined,
    notes: hasNotes ? profile.notes : p.notes,
    families: families.length ? families : p.families,
    seasons: seasons.length ? seasons : p.seasons,
    occasions: occasionsFrom(profile),
    longevity: profile.longevity != null ? toLevel(profile.longevity) : p.longevity,
    projection: profile.sillage != null ? toLevel(profile.sillage) : p.projection,
    character: characterFrom(profile) || p.character,
    profileEstimated: false,
  }
}

/** Stelle community su 5 (es. 4,6). */
export const stars = (rating?: number) => (rating == null ? null : Math.round(rating * 50) / 10)

export const LEVEL_WORD = (v?: number) =>
  v == null ? '—' : v >= 0.8 ? 'enorme' : v >= 0.65 ? 'forte' : v >= 0.5 ? 'buona' : v >= 0.35 ? 'moderata' : 'leggera'
