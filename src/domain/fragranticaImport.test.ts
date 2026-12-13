import { describe, expect, it } from 'vitest'
import { parseFragrantica } from './fragranticaImport'

describe('incolla da Fragrantica', () => {
  it('legge la descrizione in inglese', () => {
    const r = parseFragrantica(
      'Le Male Le Parfum by Jean Paul Gaultier is a Amber Fougere fragrance for men. Le Male Le Parfum was launched in 2020. Top note is Cardamom; middle notes are Lavender and Iris; base notes are Vanilla and Woody Notes.',
    )
    expect(r.brand).toBe('Jean Paul Gaultier')
    expect(r.name).toBe('Le Male Le Parfum')
    expect(r.notes.top).toEqual(['cardamom'])
    expect(r.notes.heart).toEqual(['lavender', 'iris'])
    expect(r.notes.base).toEqual(['vanilla', 'woody notes'])
    expect(r.families).toEqual(['ambrata', 'fougère'])
  })

  it('legge la piramide copiata a righe (italiano)', () => {
    const r = parseFragrantica(`Accordi principali
legnoso
100%
aromatico
fresco speziato
Note di Testa
Bergamotto
Pepe
Note di Cuore
Lavanda
Geranio
Note di Base
Ambroxan
Cedro
Vota gli ingredienti`)
    expect(r.notes.top).toEqual(['bergamotto', 'pepe'])
    expect(r.notes.heart).toEqual(['lavanda', 'geranio'])
    expect(r.notes.base).toEqual(['ambroxan', 'cedro'])
    expect(r.families[0]).toBe('legnosa')
    expect(r.families).toContain('aromatica')
  })

  it('testo senza note non inventa nulla', () => {
    const r = parseFragrantica('ciao come stai')
    expect(r.notes).toEqual({ top: [], heart: [], base: [] })
    expect(r.families).toEqual([])
  })
})
