import { describe, expect, it } from 'vitest'
import { reviewCollection, twins } from './review'
import type { Perfume } from './types'
import type { CatalogProfile } from '../services/scentrev'

let n = 0
function perfume(name: string, accords: [string, number][], seasons: Partial<Record<'spring' | 'summer' | 'fall' | 'winter', number>>, rating = 0.86): Perfume {
  n++
  const profile = {
    slug: `p-${n}`, publicId: '', name, brand: 'Marca', brandSlug: 'marca', year: 2020, description: '', gender: 0.8, rating, ratingVotes: 1000,
    longevity: 0.6, sillage: 0.6, projection: 0.6, seasons, night: 0.5, accords: accords.map(([name, pct]) => ({ name, pct })),
    notes: { top: [], heart: [], base: [] }, remindsOf: [], priceValue: 0.5,
  } as unknown as CatalogProfile
  return { id: `id-${n}`, name, brand: 'Marca', status: 'posseduto', rating: null, notes: { top: [], heart: [], base: [] }, families: [], seasons: [], occasions: [], catalog: { slug: profile.slug, how: 'trovato', profile, fetchedAt: '' } } as unknown as Perfume
}

const winter = { spring: 0.3, summer: 0.1, fall: 0.9, winter: 1 }
const summer = { spring: 0.8, summer: 1, fall: 0.3, winter: 0.1 }

describe('voto alla collezione', () => {
  it('trova i doppioni e non conta come doppioni profumi di stagioni diverse', () => {
    const a = perfume('Dolce Uno', [['vanilla', 100], ['amber', 80], ['sweet', 70]], winter)
    const b = perfume('Dolce Due', [['vanilla', 95], ['amber', 85], ['sweet', 60]], winter)
    const c = perfume('Estivo', [['vanilla', 95], ['amber', 85], ['sweet', 60]], summer)
    const t = twins([a, b, c])
    expect(t).toHaveLength(1)
    expect([t[0].a.name, t[0].b.name]).toEqual(['Dolce Uno', 'Dolce Due'])
  })

  it('una collezione tutta invernale e dolce prende un voto basso e consigli precisi', () => {
    const ps = Array.from({ length: 6 }, (_, i) => perfume(`Inverno ${i}`, [['vanilla', 100], ['amber', 70 + i]], winter))
    const r = reviewCollection(ps, [], '2026-12-14', ['tobacco'])!
    expect(r.score).toBeLessThan(5.5)
    expect(r.advice[0].title).toMatch(/primavera|estate/)
    expect(r.comment.join(' ')).toMatch(/dolce e ambrata/)
  })

  it('una collezione varia e bilanciata prende un voto alto', () => {
    const ps = [
      perfume('Agrumi', [['citrus', 100], ['fresh', 60]], summer, 0.9),
      perfume('Mare', [['aquatic', 100], ['marine', 60]], summer, 0.9),
      perfume('Verde', [['green', 100], ['herbal', 60]], { spring: 1, summer: 0.9, fall: 0.5, winter: 0.2 }, 0.9),
      perfume('Lavanda', [['aromatic', 100], ['lavender', 80]], { spring: 1, summer: 0.6, fall: 0.9, winter: 0.5 }, 0.9),
      perfume('Vaniglia', [['vanilla', 100], ['amber', 60]], winter, 0.9),
      perfume('Cuoio', [['leather', 100], ['smoky', 60]], winter, 0.9),
      perfume('Legno', [['woody', 100], ['earthy', 60]], { spring: 0.6, summer: 0.4, fall: 1, winter: 0.9 }, 0.9),
      perfume('Rosa', [['rose', 100], ['powdery', 60]], { spring: 1, summer: 0.5, fall: 0.9, winter: 0.6 }, 0.9),
      perfume('Spezie', [['warm spicy', 100], ['cinnamon', 60]], { spring: 0.5, summer: 0.2, fall: 1, winter: 0.95 }, 0.9),
    ]
    const r = reviewCollection(ps, [], '2026-12-14')!
    expect(r.score).toBeGreaterThanOrEqual(7.5)
  })
})
