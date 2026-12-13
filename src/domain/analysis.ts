// Analisi della collezione: funzioni pure usate dalla schermata Analisi.
import type { Family, Perfume, Season, WearLog } from './types'
import { isOwned } from './stats'

/** Sette "anime" olfattive, ognuna con il suo colore fisso (il colore segue la categoria, mai la posizione). */
export const PROFILE_AXES = [
  { id: 'fresco', adj: 'fresca', label: 'Fresco', color: '#338ced', families: ['agrumata', 'acquatica', 'fresca'] },
  { id: 'aromatico', adj: 'aromatica', label: 'Aromatico', color: '#0aac23', families: ['aromatica', 'fougère'] },
  { id: 'floreale', adj: 'floreale', label: 'Floreale', color: '#e24d8b', families: ['floreale', 'chypre'] },
  { id: 'dolce', adj: 'dolce', label: 'Dolce', color: '#d28e05', families: ['gourmand'] },
  { id: 'ambrato', adj: 'ambrata', label: 'Ambrato', color: '#9887ef', families: ['ambrata'] },
  { id: 'legnoso', adj: 'legnosa', label: 'Legnoso', color: '#00a888', families: ['legnosa', 'cuoio'] },
  { id: 'speziato', adj: 'speziata', label: 'Speziato', color: '#eb6263', families: ['speziata'] },
] as const satisfies readonly { id: string; adj: string; label: string; color: string; families: readonly Family[] }[]

export type AxisId = (typeof PROFILE_AXES)[number]['id']

const axisOf = (f: Family) => PROFILE_AXES.find((a) => (a.families as readonly Family[]).includes(f))

/** Collezione su cui si fa l'analisi: posseduti + in arrivo (non finiti/venduti/segnaposto). */
export const analysed = (ps: Perfume[]) => ps.filter((p) => !p.placeholder && (isOwned(p) || p.status === 'in_arrivo'))

/** Quanti profumi hanno come famiglia principale ciascuna anima. */
export function soulShare(ps: Perfume[]) {
  const out = PROFILE_AXES.map((a) => ({ ...a, count: 0 }))
  for (const p of ps) {
    const ax = p.families[0] && axisOf(p.families[0])
    if (ax) out.find((o) => o.id === ax.id)!.count++
  }
  return out
}

/** Intensità 0-100 di ogni anima: famiglia principale pesa 1, le altre 0.5; 100 = la più presente. */
export function profileRadar(ps: Perfume[]) {
  const raw = new Map<AxisId, number>(PROFILE_AXES.map((a) => [a.id, 0]))
  for (const p of ps)
    p.families.forEach((f, i) => {
      const ax = axisOf(f)
      if (ax) raw.set(ax.id, raw.get(ax.id)! + (i === 0 ? 1 : 0.5))
    })
  const max = Math.max(1, ...raw.values())
  return PROFILE_AXES.map((a) => ({ id: a.id, label: a.label, value: Math.round((raw.get(a.id)! / max) * 100) }))
}

export const SEASONS: Season[] = ['primavera', 'estate', 'autunno', 'inverno']

export function seasonCoverage(ps: Perfume[]) {
  return SEASONS.map((s) => ({ season: s, count: ps.filter((p) => p.seasons.includes(s)).length }))
}

/** Note più ricorrenti nella collezione, con i profumi che le contengono. */
export function topNotes(ps: Perfume[], n = 10) {
  const map = new Map<string, { label: string; perfumes: Set<string> }>()
  for (const p of ps)
    for (const raw of [...p.notes.top, ...p.notes.heart, ...p.notes.base]) {
      const key = raw.trim().toLowerCase()
      if (!key) continue
      const e = map.get(key) ?? { label: raw.trim(), perfumes: new Set<string>() }
      e.perfumes.add(p.name)
      map.set(key, e)
    }
  return [...map.values()]
    .map((e) => ({ label: e.label, count: e.perfumes.size, perfumes: [...e.perfumes] }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, n)
}

/** Posizione di ogni profumo nella griglia longevità × proiezione (1-5). */
export function performanceGrid(ps: Perfume[]) {
  const cells = new Map<string, Perfume[]>()
  for (const p of ps) {
    const k = `${p.longevity}-${p.projection}`
    cells.set(k, [...(cells.get(k) ?? []), p])
  }
  return [...cells.entries()].map(([k, list]) => {
    const [longevity, projection] = k.split('-').map(Number)
    return { longevity, projection, perfumes: list }
  })
}

export function brandShare(ps: Perfume[]) {
  const map = new Map<string, { count: number; spent: number }>()
  for (const p of ps) {
    const b = p.brand.trim() || '—'
    const e = map.get(b) ?? { count: 0, spent: 0 }
    e.count++
    e.spent += p.pricePaid ?? 0
    map.set(b, e)
  }
  return [...map.entries()].map(([brand, v]) => ({ brand, ...v })).sort((a, b) => b.count - a.count || b.spent - a.spent)
}

export function spending(ps: Perfume[]) {
  const priced = ps.filter((p) => p.pricePaid != null)
  const total = priced.reduce((s, p) => s + p.pricePaid!, 0)
  const perMl = priced.filter((p) => p.bottleMl).map((p) => p.pricePaid! / p.bottleMl!)
  const ml = ps.reduce((s, p) => s + (p.mlEstimated ?? p.bottleMl ?? 0), 0)
  return {
    total,
    priced: priced.length,
    average: priced.length ? total / priced.length : null,
    avgPerMl: perMl.length ? perMl.reduce((a, b) => a + b, 0) / perMl.length : null,
    mlLeft: ml,
    priciest: [...priced].sort((a, b) => b.pricePaid! - a.pricePaid!)[0] ?? null,
  }
}

/** Utilizzi al giorno nelle ultime `weeks` settimane, a colonne di 7 giorni (lun→dom), l'ultima contiene oggi. */
export function usageCalendar(logs: WearLog[], today: string, weeks = 17) {
  const count = new Map<string, number>()
  for (const l of logs) count.set(l.date, (count.get(l.date) ?? 0) + 1)
  const t = new Date(today + 'T12:00:00')
  const dow = (t.getDay() + 6) % 7 // 0 = lunedì
  const start = new Date(t)
  start.setDate(t.getDate() - dow - (weeks - 1) * 7)
  const cols: { date: string; count: number; future: boolean }[][] = []
  for (let w = 0; w < weeks; w++) {
    const col = []
    for (let d = 0; d < 7; d++) {
      const x = new Date(start)
      x.setDate(start.getDate() + w * 7 + d)
      const iso = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
      col.push({ date: iso, count: count.get(iso) ?? 0, future: iso > today })
    }
    cols.push(col)
  }
  return cols
}

/** Una frase che descrive la collezione, es. "Ambrata e speziata, nata per l'inverno". */
export function signature(ps: Perfume[]): { title: string; text: string } | null {
  if (!ps.length) return null
  const souls = soulShare(ps).filter((s) => s.count > 0).sort((a, b) => b.count - a.count)
  const seasons = seasonCoverage(ps).sort((a, b) => b.count - a.count)
  if (!souls.length) return { title: 'Collezione da scoprire', text: 'Completa le famiglie dei profumi per vedere il tuo profilo.' }
  const [a, b] = souls
  const title = b && b.count >= a.count * 0.5 ? `${a.label} e ${b.label.toLowerCase()}` : a.label
  const pct = Math.round((a.count / ps.length) * 100)
  const season = seasons[0]?.count ? seasons[0].season : null
  const weak = seasons.at(-1)
  const parts = [`Il ${pct}% della collezione ha un'anima ${a.adj}.`]
  if (season) parts.push(`La stagione più coperta è ${season === 'estate' ? "l'estate" : season === 'autunno' ? "l'autunno" : season === 'inverno' ? "l'inverno" : 'la primavera'}.`)
  if (weak && season && weak.count < Math.max(2, seasons[0].count / 3)) parts.push(`Sei scoperto in ${weak.season}: ${weak.count === 0 ? 'nessun profumo' : weak.count === 1 ? 'un solo profumo' : `solo ${weak.count} profumi`}.`)
  return { title, text: parts.join(' ') }
}
