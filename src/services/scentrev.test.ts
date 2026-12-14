import { describe, expect, it } from 'vitest'
import { normalizeHit, normalizeProfile, parseRpcPayload, unwrapToolResult } from './scentrev'

// Forma reale delle risposte ScentRev (dicembre 2026), ridotta all'essenziale.
const SSE = 'event: message\ndata: {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"{}"}],"structuredContent":{"results":[{"public_id":"p1","fragrance_slug":"creed-aventus","name":"Aventus"}]},"isError":false}}\n\n'

const PROFILE = {
  identity: {
    name: 'Aventus',
    brand_name: 'Creed',
    brand_slug: 'creed',
    release_year: 2010,
    gender: { score: 0.88, category: 'masculine' },
    rating: { score: 0.864, n_records: 26137 },
    fragrance_slug: 'creed-aventus',
  },
  performance: {
    season: { by_season: { fall: { score: 0.6 }, spring: { score: 0.9 }, summer: { score: 0.8 }, winter: { score: 0.3 } } },
    sillage: { score: 0.55 },
    longevity: { score: 0.59 },
    projection: { score: 0.55 },
    time_of_day: { score: 0.3 },
  },
  note_pyramid: { top: ['Pineapple', 'Bergamot'], middle: ['Birch'], base: ['Musk'] },
  accords: { accords: [{ name: 'fruity', percentage: 100 }, { name: 'woody', percentage: 70 }] },
  reminds_of: { reminds_of: [{ name: 'Club de Nuit Intense Man', fragrance_slug: 'armaf-club-de-nuit-intense-man', like_ratio: 0.8 }] },
  price_value: { score: 0.4 },
}

describe('ScentRev: formato reale', () => {
  it('legge lo stream SSE e lo structuredContent', () => {
    const r = parseRpcPayload(SSE)!
    const d = unwrapToolResult(r.result)
    expect(normalizeHit((d.results as Record<string, unknown>[])[0])).toMatchObject({ slug: 'creed-aventus', name: 'Aventus' })
  })
  it('errore del tool dentro structuredContent', () => {
    expect(() => unwrapToolResult({ structuredContent: { error: { code: 'rpc_timeout', message: 'Filtered search exceeded the time limit.' } } })).toThrow(/troppo/)
  })
  it('errore del tool con isError', () => {
    expect(() => unwrapToolResult({ isError: true, content: [{ type: 'text', text: 'Output validation error' }] })).toThrow(/Output validation error/)
  })
  it('normalizza la scheda completa', () => {
    const p = normalizeProfile('creed-aventus', PROFILE)
    expect(p).toMatchObject({ name: 'Aventus', brand: 'Creed', year: 2010, rating: 0.864, ratingVotes: 26137, longevity: 0.59, night: 0.3 })
    expect(p.notes).toEqual({ top: ['Pineapple', 'Bergamot'], heart: ['Birch'], base: ['Musk'] })
    expect(p.seasons).toEqual({ fall: 0.6, spring: 0.9, summer: 0.8, winter: 0.3 })
    expect(p.accords[0]).toEqual({ name: 'fruity', pct: 100 })
    expect(p.remindsOf[0].slug).toBe('armaf-club-de-nuit-intense-man')
  })
})

export { PROFILE }
