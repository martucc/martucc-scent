// Ricerca di un profumo della collezione nel catalogo: abbinamento, scheda completa, foto.
import type { Perfume } from '../domain/types'
import { pickMatch } from '../domain/catalogMatch'
import { applyProfile } from '../domain/catalogProfile'
import { CatalogError, getProfile, search, type SearchHit } from './scentrev'
import { fetchPhoto } from './photos'

export type LookupOutcome = 'trovato' | 'da_scegliere' | 'non_trovato' | 'errore'

export interface LookupResult {
  outcome: LookupOutcome
  perfume: Perfume
  text: string
}

/** Senza scheda del catalogo: da cercare. */
export const needsCatalog = (p: Perfume) => !p.placeholder && !p.catalog

export async function linkPerfume(apiKey: string, p: Perfume, hit: SearchHit, how: 'trovato' | 'scelto'): Promise<Perfume> {
  const profile = await getProfile(apiKey, hit.slug)
  let next = applyProfile(p, profile, how)
  if (!next.image) {
    const photo = await fetchPhoto(profile.name || p.name, profile.brand || p.brand)
    if (photo) next = { ...next, ...photo }
  }
  return next
}

export async function lookupPerfume(apiKey: string, p: Perfume): Promise<LookupResult> {
  const now = new Date().toISOString()
  try {
    let hits = await search(apiKey, `${p.brand} ${p.name}`.trim())
    let r = pickMatch(p.brand, p.name, hits)
    if (r.status !== 'trovato') {
      hits = [...hits, ...(await search(apiKey, p.name))]
      r = pickMatch(p.brand, p.name, hits)
    }
    if (r.status === 'trovato') {
      const next = await linkPerfume(apiKey, p, r.hit, 'trovato')
      return { outcome: 'trovato', perfume: next, text: r.hit.name }
    }
    if (r.status === 'da_scegliere')
      return {
        outcome: 'da_scegliere',
        perfume: { ...p, match: { status: 'da_scegliere', options: r.options, at: now } },
        text: `${r.options.length} versioni simili: scegli tu`,
      }
    return {
      outcome: 'non_trovato',
      perfume: { ...p, match: { status: 'non_trovato', options: r.options, at: now } },
      text: 'Non trovato con questo nome',
    }
  } catch (e) {
    if (e instanceof CatalogError && e.fatal) throw e
    const msg = (e as Error).message
    return { outcome: 'errore', perfume: { ...p, match: { status: 'errore', error: msg, at: now } }, text: msg }
  }
}
