import { describe, expect, it } from 'vitest'
import { pickMatch } from './catalogMatch'
import { applyProfile } from './catalogProfile'
import { normalizeProfile } from '../services/scentrev'
import { fromSimple } from './importCollection'
import { PROFILE } from '../services/scentrev.test'

const h = (slug: string, name: string) => ({ slug, name })

describe('abbinamento al catalogo (casi reali)', () => {
  it('sceglie la versione esatta tra le varianti', () => {
    const r = pickMatch('Afnan', '9PM', [h('afnan-9pm', '9pm'), h('afnan-9pm-elixir', '9PM Elixir'), h('afnan-9pm-pour-femme', '9PM Pour Femme')])
    expect(r.status === 'trovato' && r.hit.slug).toBe('afnan-9pm')
  })
  it('il brand nel nome del catalogo non conta', () => {
    const r = pickMatch('Prada', "L'Homme", [h('prada-prada-l-homme-intense', "Prada L'Homme Intense"), h('prada-prada-l-homme', "Prada L'Homme")])
    expect(r.status === 'trovato' && r.hit.slug).toBe('prada-prada-l-homme')
  })
  it('"D by Diesel" vale come "D"', () => {
    const r = pickMatch('Diesel', 'D', [h('diesel-d-red-le-parfum', 'D Red Le Parfum'), h('diesel-d-by-diesel', 'D by Diesel')])
    expect(r.status === 'trovato' && r.hit.slug).toBe('diesel-d-by-diesel')
  })
  it('brand con nome lungo nel catalogo (Lattafa Perfumes, Giorgio Armani)', () => {
    expect(pickMatch('Lattafa', 'Khamrah', [h('lattafa-perfumes-khamrah-qahwa', 'Khamrah Qahwa'), h('lattafa-perfumes-khamrah', 'Khamrah')]).status).toBe('trovato')
    expect(
      pickMatch('Emporio Armani', 'Stronger With You Intensely', [h('giorgio-armani-emporio-armani-stronger-with-you-intensely', 'Emporio Armani Stronger With You Intensely')]).status,
    ).toBe('trovato')
  })
  it('più anni dello stesso profumo: decide Martucc', () => {
    const r = pickMatch('Dior', 'Homme Intense', [
      h('prada-prada-l-homme-intense', "Prada L'Homme Intense"),
      h('dior-dior-homme-intense-2011', 'Dior Homme Intense 2011'),
      h('dior-dior-homme-intense-2007', 'Dior Homme Intense 2007'),
    ])
    expect(r.status).toBe('da_scegliere')
    expect(r.options.map((o) => o.slug)).toEqual(['dior-dior-homme-intense-2011', 'dior-dior-homme-intense-2007'])
  })
  it('stesso nome, altro brand: non trovato', () => {
    expect(pickMatch('Prada', "L'Homme Intense", [h('elie-saab-l-homme-intense', "L'Homme Intense")]).status).toBe('non_trovato')
  })
})

describe('scheda del catalogo → profumo', () => {
  it('note, famiglie, stagioni, livelli; prezzo e voto restano', () => {
    const base = { ...fromSimple({ brand: 'Creed', name: 'Aventus', status: 'owned' }), pricePaid: 250, rating: 9 }
    const out = applyProfile(base, normalizeProfile('creed-aventus', PROFILE), 'trovato')
    expect(out.catalog?.slug).toBe('creed-aventus')
    expect(out.notes.top).toEqual(['Pineapple', 'Bergamot'])
    expect(out.families).toEqual(['legnosa'])
    expect(out.seasons).toEqual(['primavera', 'estate', 'autunno'])
    expect(out.longevity).toBe(3)
    expect(out.occasions).toContain('lavoro')
    expect(out.character).toBe('Fruttato e legnoso')
    expect(out.pricePaid).toBe(250)
    expect(out.rating).toBe(9)
    expect(out.profileEstimated).toBe(false)
  })
})
