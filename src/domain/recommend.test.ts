import { describe, expect, it } from 'vitest'
import { recommend, computeSprays, heaviness } from './recommend'
import { SEED_PERFUMES } from '../data/seed'
import type { DayContext, Perfume, WearLog } from './types'

// Profumi di prova (fittizi, solo per i test) per avere concorrenza nel ranking.
const fresh: Perfume = {
  ...SEED_PERFUMES[0],
  id: 'test-fresh',
  brand: 'Test',
  name: 'Agrumato Estivo',
  families: ['agrumata', 'acquatica'],
  seasons: ['estate', 'primavera'],
  occasions: ['lavoro', 'palestra', 'università'],
  longevity: 2,
  projection: 2,
  character: 'Fresco e luminoso',
  rating: 8,
  status: 'posseduto',
}
const beast: Perfume = {
  ...SEED_PERFUMES[0],
  id: 'test-beast',
  brand: 'Test',
  name: 'Cuoio Bomba',
  concentration: 'Parfum',
  families: ['cuoio', 'speziata'],
  seasons: ['inverno'],
  occasions: ['sera'],
  longevity: 5,
  projection: 5,
  character: 'Scuro e fumoso',
  rating: 7,
  status: 'posseduto',
}

const woody: Perfume = {
  ...SEED_PERFUMES[0],
  id: 'test-woody',
  brand: 'Test',
  name: 'Legno Invernale',
  families: ['legnosa', 'aromatica'],
  seasons: ['autunno', 'inverno'],
  occasions: ['lavoro', 'università'],
  longevity: 4,
  projection: 3,
  character: 'Secco e ordinato',
  rating: 7,
  status: 'posseduto',
}

const collection = [...SEED_PERFUMES, fresh, beast, woody]

function ctx(over: Partial<DayContext> = {}): DayContext {
  return {
    date: '2026-12-14',
    weather: { tempC: 4, humidity: 80, windKmh: 8, source: 'manuale', fetchedAt: '2026-12-14T07:00:00Z' },
    occasion: 'lavoro',
    setting: 'chiuso',
    outfit: { style: 'smart', colors: 'scuri' },
    intensity: 'media',
    ...over,
  }
}

describe('esempio del brief', () => {
  it('4°C, ufficio, outfit scuro → Le Male Le Parfum, 3 spruzzi', () => {
    const r = recommend(collection, [], ctx())
    expect(r.top[0].perfume.name).toBe('Le Male Le Parfum')
    expect(r.top[0].sprays).toBe(3)
    expect(r.top[0].motivation).toMatch(/Dolce e pulito/)
    expect(r.top[0].motivation).toMatch(/senza diventare pesante in ambiente chiuso/)
  })
})

describe('esclusioni', () => {
  it('Le Beau Paradise Garden in arrivo è escluso dai consigli', () => {
    const r = recommend(collection, [], ctx({ weather: { ...ctx().weather, tempC: 27 } }))
    expect(r.ranked.find((x) => x.perfume.id === 'jpg-le-beau-paradise-garden')).toBeUndefined()
    expect(r.excluded.find((x) => x.perfume.id === 'jpg-le-beau-paradise-garden')?.reason).toMatch(/In arrivo/)
  })
  it('quando arriva torna consigliabile', () => {
    const delivered = collection.map((p) =>
      p.id === 'jpg-le-beau-paradise-garden' ? { ...p, status: 'posseduto' as const } : p,
    )
    const r = recommend(delivered, [], ctx())
    expect(r.ranked.some((x) => x.perfume.id === 'jpg-le-beau-paradise-garden')).toBe(true)
  })
})

describe('meteo e occasione', () => {
  it('col caldo in palestra vince il fresco', () => {
    const r = recommend(collection, [], ctx({
      weather: { ...ctx().weather, tempC: 30, humidity: 60 },
      occasion: 'palestra',
      setting: 'chiuso',
      outfit: { style: 'sportivo', colors: 'chiari' },
      intensity: 'leggera',
    }))
    expect(r.top[0].perfume.id).toBe('test-fresh')
  })
  it('il peso dei profumi è ordinato', () => {
    expect(heaviness(fresh)).toBeLessThan(heaviness(SEED_PERFUMES[0]))
    expect(heaviness(SEED_PERFUMES[0])).toBeLessThan(heaviness(beast))
  })
})

describe('rotazione', () => {
  const log = (perfumeId: string, date: string, extra: Partial<WearLog> = {}): WearLog => ({
    id: `${perfumeId}-${date}`,
    perfumeId,
    date,
    occasion: 'lavoro',
    setting: 'chiuso',
    weather: { tempC: 4, humidity: 80, windKmh: 8 },
    sprays: 3,
    durationHours: 8,
    compliments: 0,
    outfit: { style: 'smart', colors: 'scuri' },
    ...extra,
  })

  it('penalizza il profumo usato ieri', () => {
    const r = recommend(collection, [log('jpg-le-male-le-parfum', '2026-12-13')], ctx())
    const leMale = r.ranked.find((x) => x.perfume.id === 'jpg-le-male-le-parfum')!
    const rot = leMale.factors.find((f) => f.key === 'rotazione')!
    expect(rot.points).toBe(-25)
    expect(r.top[0].perfume.id).not.toBe('jpg-le-male-le-parfum')
  })
  it('premia il trascurato se adatto', () => {
    const r = recommend(collection, [log('jpg-le-male-le-parfum', '2026-11-01')], ctx())
    const rot = r.top[0].factors.find((f) => f.key === 'rotazione')!
    expect(rot.points).toBeGreaterThan(0)
    expect(rot.detail).toMatch(/Trascurato/)
  })
  it('i complimenti nello storico aumentano il punteggio', () => {
    const base = recommend(collection, [], ctx()).top[0].score
    const withLikes = recommend(
      collection,
      [log('jpg-le-male-le-parfum', '2026-11-20', { compliments: 2 })],
      ctx(),
    ).top[0]
    expect(withLikes.factors.find((f) => f.key === 'storico')!.points).toBeGreaterThan(0)
    expect(withLikes.score).toBeGreaterThanOrEqual(base)
  })
})

describe('spruzzi', () => {
  it('restano tra 1 e 6', () => {
    const hot = computeSprays(beast, ctx({ weather: { ...ctx().weather, tempC: 35 }, intensity: 'leggera' }))
    const cold = computeSprays(fresh, ctx({ setting: 'aperto', intensity: 'decisa', occasion: 'sera' }))
    expect(hot.sprays).toBeGreaterThanOrEqual(1)
    expect(cold.sprays).toBeLessThanOrEqual(6)
    expect(hot.sprays).toBeLessThan(cold.sprays)
  })
})
