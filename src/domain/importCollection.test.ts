import { describe, expect, it } from 'vitest'
import { importCollection } from './importCollection'
import { initialData } from '../services/storage'

const simple = JSON.stringify({
  perfumes: [
    { id: 'a', brand: 'Brand A', name: 'Uno', concentration: null, sizeMl: null, remainingMl: null, pricePaidEur: null, purchasedAt: null, status: 'owned', catalogSearchQuery: 'Brand A Uno', matchWarning: 'Non confondere con Uno Intense.' },
    { id: 'b', brand: 'Brand B', name: 'Due', concentration: 'Eau de Parfum', sizeMl: 100, remainingMl: 80, pricePaidEur: 70.5, purchasedAt: '2026-12-01', status: 'owned' },
  ],
})

describe('import collezione', () => {
  it('importa il formato semplice senza inventare campi', () => {
    const r = importCollection(initialData(), simple)
    expect(r.added).toBe(2)
    const [a, b] = r.data.perfumes
    expect(a).toMatchObject({ concentration: null, bottleMl: null, pricePaid: null, rating: null, status: 'posseduto', catalogQuery: 'Brand A Uno', profileEstimated: true })
    expect(b).toMatchObject({ concentration: 'EDP', bottleMl: 100, mlEstimated: 80, pricePaid: 70.5, purchaseDate: '2026-12-01' })
  })
  it('reimportando aggiorna invece di duplicare', () => {
    const once = importCollection(initialData(), simple).data
    const twice = importCollection(once, simple)
    expect(twice.updated).toBe(2)
    expect(twice.data.perfumes).toHaveLength(2)
  })
  it('rifiuta file non validi', () => {
    expect(() => importCollection(initialData(), 'ciao')).toThrow(/JSON/)
    expect(() => importCollection(initialData(), '{"x":1}')).toThrow(/elenco/)
  })
})
