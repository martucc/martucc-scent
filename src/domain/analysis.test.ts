import { describe, expect, it } from 'vitest'
import { fromSimple } from './importCollection'
import { profileRadar, seasonCoverage, signature, soulShare, topNotes, usageCalendar } from './analysis'
import type { Perfume } from './types'

const p = (name: string, families: Perfume['families'], seasons: Perfume['seasons'], notes: string[] = []): Perfume => ({
  ...fromSimple({ brand: 'X', name, status: 'owned' }),
  families,
  seasons,
  notes: { top: notes, heart: [], base: [] },
})

const ps = [
  p('A', ['ambrata', 'speziata'], ['inverno', 'autunno'], ['Vaniglia', 'Cannella']),
  p('B', ['ambrata'], ['inverno'], ['vaniglia']),
  p('C', ['agrumata'], ['estate'], ['Bergamotto']),
]

describe('analisi', () => {
  it('anima olfattiva dalla famiglia principale', () => {
    const s = soulShare(ps)
    expect(s.find((x) => x.id === 'ambrato')!.count).toBe(2)
    expect(s.find((x) => x.id === 'fresco')!.count).toBe(1)
  })
  it('radar normalizzato su 100', () => {
    const r = profileRadar(ps)
    expect(r.find((x) => x.id === 'ambrato')!.value).toBe(100)
    expect(r.find((x) => x.id === 'speziato')!.value).toBe(25)
  })
  it('note unite senza distinguere maiuscole', () => {
    expect(topNotes(ps)[0]).toMatchObject({ label: 'Vaniglia', count: 2 })
  })
  it('stagioni e firma', () => {
    expect(seasonCoverage(ps).find((s) => s.season === 'primavera')!.count).toBe(0)
    const sig = signature(ps)!
    expect(sig.title).toBe('Ambrato e fresco')
    expect(sig.text).toContain('67%')
    expect(sig.text).toContain('primavera')
  })
  it('calendario di 17 settimane che termina con la settimana di oggi', () => {
    const cols = usageCalendar([{ date: '2026-12-13' } as never], '2026-12-13')
    expect(cols).toHaveLength(17)
    expect(cols.at(-1)!.at(-1)).toMatchObject({ date: '2026-12-13', count: 1, future: false })
  })
})
