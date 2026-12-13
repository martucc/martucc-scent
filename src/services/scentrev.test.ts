import { describe, expect, it } from 'vitest'
import { findList, normalizeItem, parseRpcPayload, unwrapToolResult } from './scentrev'

describe('client ScentRev', () => {
  it('legge risposte SSE', () => {
    const r = parseRpcPayload('event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"ok":true}}\n\n')
    expect(r?.result).toEqual({ ok: true })
  })
  it('estrae JSON dal contenuto testuale del tool', () => {
    const out = unwrapToolResult({ content: [{ type: 'text', text: '{"results":[{"name":"A","brand":"B"}]}' }] })
    expect(findList(out)).toHaveLength(1)
  })
  it('normalizza campi diversi', () => {
    const i = normalizeItem({
      slug: 'jpg-le-male',
      name: 'Le Male Le Parfum',
      brand: { name: 'Jean Paul Gaultier' },
      note_pyramid: { top: [{ name: 'Cardamom' }], middle: ['Lavender', 'Iris'], base: 'Vanilla, Woody Notes' },
      accords: [{ name: 'amber', percentage: 100 }, { name: 'aromatic', percentage: 70 }],
      rating: 0.86,
    })
    expect(i.brand).toBe('Jean Paul Gaultier')
    expect(i.notes.top).toEqual(['Cardamom'])
    expect(i.notes.base).toEqual(['Vanilla', 'Woody Notes'])
    expect(i.accords[0]).toEqual({ name: 'amber', strength: 100 })
    expect(i.rating).toBeCloseTo(4.3)
  })
})
