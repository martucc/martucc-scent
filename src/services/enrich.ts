import type { Perfume } from '../domain/types'
import { applyCatalog, pickMatch } from '../domain/catalogMatch'
import { CatalogError, getProfile, searchCatalog } from './scentrev'

export interface EnrichOutcome {
  id: string
  name: string
  status: 'ok' | 'check' | 'error'
  detail: string
}

/** Profumi che hanno bisogno del catalogo: profilo stimato o senza note, non ancora abbinati. */
export function needsCatalog(p: Perfume) {
  const noNotes = !p.notes.top.length && !p.notes.heart.length && !p.notes.base.length
  return !p.placeholder && !p.catalogId && (p.profileEstimated || noNotes)
}

/**
 * Completa i profumi dal catalogo, uno alla volta (2 chiamate ciascuno: ricerca + scheda).
 * Si ferma subito se la chiave non è valida o il limite giornaliero è raggiunto.
 */
export async function enrichFromCatalog(
  apiKey: string,
  perfumes: Perfume[],
  onUpdate: (p: Perfume) => void,
  onProgress: (done: number, total: number, outcome: EnrichOutcome) => void,
): Promise<EnrichOutcome[]> {
  const todo = perfumes.filter(needsCatalog)
  const outcomes: EnrichOutcome[] = []
  for (const [i, p] of todo.entries()) {
    let outcome: EnrichOutcome
    try {
      const results = await searchCatalog(apiKey, p.catalogQuery ?? `${p.brand} ${p.name}`)
      const { item, reason } = pickMatch(p, results)
      if (!item) {
        outcome = { id: p.id, name: p.name, status: 'check', detail: reason ?? 'Da scegliere a mano' }
      } else {
        const full = await getProfile(apiKey, item)
        onUpdate(applyCatalog(p, full))
        outcome = { id: p.id, name: p.name, status: 'ok', detail: `${full.brand} ${full.name}`.trim() }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Errore'
      outcome = { id: p.id, name: p.name, status: 'error', detail: msg }
      outcomes.push(outcome)
      onProgress(i + 1, todo.length, outcome)
      if (e instanceof CatalogError && /chiave|limite|raggiungibile/i.test(msg)) break
      continue
    }
    outcomes.push(outcome)
    onProgress(i + 1, todo.length, outcome)
  }
  return outcomes
}
