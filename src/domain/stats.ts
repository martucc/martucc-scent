import type { Family, Perfume, Season, WearLog } from './types'
import { daysBetween } from '../lib/dates'

/** ml consumati per spruzzo (stima media di un nebulizzatore). */
export const ML_PER_SPRAY = 0.1

export const isReal = (p: Perfume) => !p.placeholder
export const isOwned = (p: Perfume) => isReal(p) && p.status === 'posseduto'

export interface PerfumeUsage {
  perfume: Perfume
  wears: number
  sprays: number
  compliments: number
  lastUsed: string | null
  daysSinceLast: number | null
  costPerWear: number | null
}

export function usageByPerfume(perfumes: Perfume[], logs: WearLog[], today: string): PerfumeUsage[] {
  return perfumes.filter(isReal).map((p) => {
    const mine = logs.filter((l) => l.perfumeId === p.id)
    const lastUsed = mine.length ? mine.reduce((a, b) => (a.date > b.date ? a : b)).date : null
    return {
      perfume: p,
      wears: mine.length,
      sprays: mine.reduce((s, l) => s + l.sprays, 0),
      compliments: mine.reduce((s, l) => s + l.compliments, 0),
      lastUsed,
      daysSinceLast: lastUsed ? daysBetween(lastUsed, today) : null,
      costPerWear: p.pricePaid != null ? p.pricePaid / Math.max(1, mine.length) : null,
    }
  })
}

export function mostUsed(u: PerfumeUsage[], n = 5) {
  return u.filter((x) => x.wears > 0).sort((a, b) => b.wears - a.wears).slice(0, n)
}

/** Posseduti mai usati o fermi da almeno `days` giorni. */
export function neglected(u: PerfumeUsage[], days = 14) {
  return u
    .filter((x) => isOwned(x.perfume) && (x.daysSinceLast == null || x.daysSinceLast >= days))
    .sort((a, b) => (b.daysSinceLast ?? 9999) - (a.daysSinceLast ?? 9999))
}

export function distribution<K extends string>(perfumes: Perfume[], pick: (p: Perfume) => K[]): { key: K; count: number }[] {
  const map = new Map<K, number>()
  for (const p of perfumes.filter(isReal)) for (const k of pick(p)) map.set(k, (map.get(k) ?? 0) + 1)
  return [...map.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count)
}

export const bySeason = (ps: Perfume[]) => distribution<Season>(ps, (p) => p.seasons)
export const byFamily = (ps: Perfume[]) => distribution<Family>(ps, (p) => p.families.slice(0, 1))

export function collectionValue(perfumes: Perfume[]) {
  return perfumes.filter(isReal).reduce((s, p) => s + (p.pricePaid ?? 0), 0)
}
