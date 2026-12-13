import { describe, expect, it } from 'vitest'
import { applyCatalog, pickMatch } from './catalogMatch'
import { fromSimple } from './importCollection'
import type { CatalogItem } from '../services/scentrev'

const item = (brand: string, name: string, extra: Partial<CatalogItem> = {}): CatalogItem => ({
  id: `${brand}-${name}`.toLowerCase().replace(/\W+/g, '-'),
  brand,
  name,
  notes: { top: [], heart: [], base: [] },
  accords: [],
  ...extra,
})

const p = (brand: string, name: string) => fromSimple({ brand, name, status: 'owned' })

describe('abbinamento al catalogo', () => {
  it('sceglie la variante esatta e scarta le simili', () => {
    const r = pickMatch(p('Jean Paul Gaultier', 'Le Male Le Parfum'), [
      item('Jean Paul Gaultier', 'Le Male'),
      item('Jean Paul Gaultier', 'Le Male Elixir'),
      item('Jean Paul Gaultier', 'Le Male Le Parfum'),
      item('Jean Paul Gaultier', 'Le Male Le Parfum Intense'),
    ])
    expect(r.item?.name).toBe('Le Male Le Parfum')
  })
  it('non confonde Le Beau Le Parfum con Paradise Garden', () => {
    const r = pickMatch(p('Jean Paul Gaultier', 'Le Beau Le Parfum'), [
      item('Jean Paul Gaultier', 'Le Beau Paradise Garden'),
      item('Jean Paul Gaultier', 'Le Beau Le Parfum'),
    ])
    expect(r.item?.name).toBe('Le Beau Le Parfum')
  })
  it('9PM non diventa 9PM Elixir', () => {
    const r = pickMatch(p('Afnan', '9PM'), [item('Afnan', '9PM Elixir'), item('Afnan', '9PM')])
    expect(r.item?.name).toBe('9PM')
  })
  it('brand diverso = nessun abbinamento', () => {
    expect(pickMatch(p('Diesel', 'D'), [item('Dior', 'D')]).item).toBeNull()
  })
  it('solo varianti diverse = da controllare', () => {
    expect(pickMatch(p('Dior', 'Homme Intense'), [item('Dior', 'Homme Intense 2011 Parfum Edition Limited')]).item).toBeNull()
  })
  it('accetta il nome con il brand davanti', () => {
    expect(pickMatch(p('Lattafa', 'Khamrah'), [item('Lattafa', 'Lattafa Khamrah')]).item).not.toBeNull()
  })
})

describe('applica i dati del catalogo', () => {
  it('note, famiglie, longevità e stagioni; non tocca prezzo e voto', () => {
    const base = { ...p('Jean Paul Gaultier', 'Le Male Le Parfum'), pricePaid: 99, rating: 9 }
    const out = applyCatalog(
      base,
      item('Jean Paul Gaultier', 'Le Male Le Parfum', {
        notes: { top: ['Cardamom'], heart: ['Lavender', 'Iris'], base: ['Vanilla'] },
        accords: [{ name: 'aromatic', strength: 60 }, { name: 'amber', strength: 100 }],
        longevity: 0.82,
        sillage: 0.6,
        seasonality: { winter: 0.9, fall: 0.8, summer: 0.1 },
      }),
    )
    expect(out.families).toEqual(['ambrata', 'aromatica'])
    expect(out.notes.heart).toEqual(['Lavender', 'Iris'])
    expect(out.longevity).toBe(4)
    expect(out.projection).toBe(3)
    expect(out.seasons).toEqual(['inverno', 'autunno'])
    expect(out.pricePaid).toBe(99)
    expect(out.rating).toBe(9)
    expect(out.profileEstimated).toBe(false)
  })
})
