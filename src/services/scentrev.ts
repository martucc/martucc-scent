/**
 * CATALOGO PROFUMI — ScentRev (https://mcp.scentrev.com), 126.000+ profumi.
 *
 * Endpoint MCP https://api.scentrev.com/mcp/ (JSON-RPC su HTTP, risposte in SSE),
 * con la chiave personale di Martucc salvata solo sul telefono.
 * Piano gratuito: 300 chiamate al giorno, 1.500 a settimana; le liste tornano al massimo 10 righe.
 *
 * Il formato è stato verificato con chiamate reali (dicembre 2026):
 *  - search_fragrances { query, limit } → { results: [{ public_id, fragrance_slug, name, brand_name?, brand_slug? }] }
 *  - get_fragrance_profile { fragrance_slug, sections: [...] } → { identity, performance, note_pyramid, accords, reminds_of }
 *  - search_fragrances_filtered { notes, filter_gender, exclude_slugs, ... } → { results: [...] }
 *  - recommend { intent: 'next_bottle', owned_slugs } → { summary, picks: [{ fragrance_slug, name, verdict }] }
 * Gli errori dei tool arrivano come isError (testo) oppure come { error: { code, message } }.
 *
 * Su Android le chiamate passano da CapacitorHttp (nativo), quindi niente blocchi CORS.
 */

const ENDPOINT = 'https://api.scentrev.com/mcp/'
const SHOP_SEARCH = 'https://api.scentrev.com/api/v1/fragrances/search'

export class CatalogError extends Error {
  /** Dettaglio tecnico (codice HTTP, testo del server) mostrato in Profilo → Diagnostica. */
  detail?: string
  /** true se ha senso fermare tutto (chiave, limite, rete). */
  fatal: boolean
  constructor(message: string, detail?: string, fatal = false) {
    super(message)
    this.detail = detail
    this.fatal = fatal
  }
}

// ---------- registro diagnostico (ultime 30 chiamate) ----------

export interface CatalogLogEntry {
  at: string
  what: string
  ok: boolean
  detail: string
}
export const catalogLog: CatalogLogEntry[] = []
export function log(what: string, ok: boolean, detail: string) {
  catalogLog.unshift({ at: new Date().toISOString(), what, ok, detail: detail.slice(0, 400) })
  catalogLog.length = Math.min(catalogLog.length, 30)
}

// ---------- trasporto MCP ----------

let sessionId: string | null = null
let sessionKey: string | null = null
let rpcId = 1

async function rpc(apiKey: string, method: string, params?: unknown, notification = false): Promise<unknown> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${apiKey.trim()}`,
    'MCP-Protocol-Version': '2025-06-18',
  }
  if (sessionId) headers['Mcp-Session-Id'] = sessionId
  const body = notification ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: rpcId++, method, params }
  let res: Response
  try {
    res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) })
  } catch (e) {
    log(method, false, `rete: ${(e as Error).message}`)
    throw new CatalogError('Catalogo non raggiungibile: controlla la connessione.', (e as Error).message, true)
  }
  const text = await res.text().catch(() => '')
  if (!res.ok && res.status !== 202) {
    log(method, false, `HTTP ${res.status}: ${text}`)
    if (res.status === 401) throw new CatalogError('Chiave ScentRev non valida o revocata.', `HTTP 401 ${text}`, true)
    if (res.status === 403 && /1010|cloudflare|banned|browser/i.test(text))
      throw new CatalogError('ScentRev ha bloccato la richiesta dal telefono (protezione anti-bot).', `HTTP 403 ${text}`, true)
    if (res.status === 403) throw new CatalogError('ScentRev ha rifiutato la chiave.', `HTTP 403 ${text}`, true)
    if (res.status === 429) throw new CatalogError('Limite giornaliero di ScentRev raggiunto (300 chiamate). Riprova domani.', `HTTP 429 ${text}`, true)
    if ((res.status === 404 || res.status === 400) && /session/i.test(text)) throw new SessionExpired()
    throw new CatalogError(`ScentRev ha risposto con errore ${res.status}.`, `HTTP ${res.status} ${text}`)
  }
  const sid = res.headers.get('Mcp-Session-Id') ?? res.headers.get('mcp-session-id')
  if (sid) sessionId = sid
  if (notification) return null
  const json = parseRpcPayload(text)
  if (!json) {
    log(method, false, `risposta vuota o illeggibile: ${text}`)
    throw new CatalogError('Risposta del catalogo illeggibile.', text)
  }
  if (json.error) {
    log(method, false, JSON.stringify(json.error))
    if (/session/i.test(json.error.message ?? '')) throw new SessionExpired()
    throw new CatalogError(json.error.message ?? 'Errore del catalogo', JSON.stringify(json.error))
  }
  return json.result
}

class SessionExpired extends Error {}

/** La risposta può essere JSON semplice o uno stream SSE con righe "data: {...}". */
export function parseRpcPayload(text: string): { result?: unknown; error?: { message?: string } } | null {
  const t = text.trim()
  if (!t) return null
  if (t.startsWith('{')) {
    try {
      return JSON.parse(t)
    } catch {
      return null
    }
  }
  const datas = t
    .split(/\r?\n/)
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trim())
    .filter(Boolean)
  for (let i = datas.length - 1; i >= 0; i--) {
    try {
      const j = JSON.parse(datas[i])
      if ('result' in j || 'error' in j) return j
    } catch {
      /* riga non JSON */
    }
  }
  return null
}

async function ensureSession(apiKey: string) {
  if (sessionId && sessionKey === apiKey) return
  sessionId = null
  sessionKey = apiKey
  await rpc(apiKey, 'initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'martucc-scent', version: '1.0.0' },
  })
  await rpc(apiKey, 'notifications/initialized', undefined, true)
}

/** Chiama un tool MCP e restituisce lo structuredContent (o il JSON del testo). */
export async function callTool(apiKey: string, name: string, args: Record<string, unknown>): Promise<Obj> {
  if (!apiKey.trim()) throw new CatalogError('Inserisci la chiave ScentRev in Impostazioni.', undefined, true)
  await ensureSession(apiKey)
  let result: unknown
  try {
    result = await rpc(apiKey, 'tools/call', { name, arguments: args })
  } catch (e) {
    if (!(e instanceof SessionExpired)) throw e
    sessionId = null
    await ensureSession(apiKey)
    result = await rpc(apiKey, 'tools/call', { name, arguments: args })
  }
  try {
    const out = unwrapToolResult(result)
    log(name, true, JSON.stringify(args))
    return out
  } catch (e) {
    log(name, false, `${JSON.stringify(args)} → ${(e as Error).message}`)
    throw e
  }
}

export function unwrapToolResult(result: unknown): Obj {
  const r = result as { structuredContent?: unknown; content?: { type: string; text?: string }[]; isError?: boolean }
  const text = r?.content?.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n') ?? ''
  if (r?.isError) throw new CatalogError(friendlyToolError(text), text)
  let data: unknown = r?.structuredContent
  if (!isObj(data)) {
    try {
      data = JSON.parse(text)
    } catch {
      throw new CatalogError('Risposta del catalogo in un formato inatteso.', text)
    }
  }
  const obj = data as Obj
  if (isObj(obj.error)) {
    const err = obj.error as { code?: string; message?: string; retryable?: boolean }
    throw new CatalogError(friendlyToolError(err.message ?? err.code ?? ''), JSON.stringify(err))
  }
  return obj
}

function friendlyToolError(msg: string) {
  if (/timeout|time limit/i.test(msg)) return 'Il catalogo ci ha messo troppo. Riprova tra poco.'
  if (/not found|unknown slug|no fragrance/i.test(msg)) return 'Profumo non trovato nel catalogo.'
  if (/limit|quota/i.test(msg)) return 'Limite di ScentRev raggiunto. Riprova domani.'
  return msg ? `Errore del catalogo: ${msg.slice(0, 140)}` : 'Errore del catalogo.'
}

// ---------- tipi normalizzati ----------

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const score = (v: unknown) => (isObj(v) ? num(v.score) : num(v))
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])

export interface SearchHit {
  slug: string
  publicId?: string
  name: string
  brand?: string
  brandSlug?: string
  /** Voto community 0-1, quando la ricerca lo include. */
  rating?: number
}

export interface CatalogProfile {
  slug: string
  publicId?: string
  name: string
  brand: string
  brandSlug?: string
  year?: number
  description?: string
  /** 0 = femminile, 1 = maschile. */
  gender?: number
  /** Voto community 0-1 (×5 = stelle) e numero di voti. */
  rating?: number
  ratingVotes?: number
  longevity?: number
  sillage?: number
  projection?: number
  /** Idoneità per stagione 0-1. */
  seasons: Partial<Record<'spring' | 'summer' | 'fall' | 'winter', number>>
  /** 0 = da giorno, 1 = da sera. */
  night?: number
  accords: { name: string; pct: number }[]
  notes: { top: string[]; heart: string[]; base: string[] }
  remindsOf: { slug: string; name: string; ratio: number }[]
  priceValue?: number
}

export function normalizeHit(o: Obj): SearchHit | null {
  const slug = str(o.fragrance_slug) || str(o.slug)
  const name = str(o.name) || str(o.fragrance_name)
  if (!slug || !name) return null
  return {
    slug,
    publicId: str(o.public_id) || undefined,
    name,
    brand: str(o.brand_name) || undefined,
    brandSlug: str(o.brand_slug) || undefined,
    rating: score(o.rating),
  }
}

export function normalizeProfile(slug: string, o: Obj): CatalogProfile {
  const id = isObj(o.identity) ? o.identity : {}
  const perf = isObj(o.performance) ? o.performance : {}
  const pyr = isObj(o.note_pyramid) ? o.note_pyramid : {}
  const acc = isObj(o.accords) ? o.accords : {}
  const rem = isObj(o.reminds_of) ? o.reminds_of : {}
  const season = isObj(perf.season) && isObj(perf.season.by_season) ? (perf.season.by_season as Obj) : {}
  const seasons: CatalogProfile['seasons'] = {}
  for (const k of ['spring', 'summer', 'fall', 'winter'] as const) {
    const s = score(season[k])
    if (s != null) seasons[k] = s
  }
  const rating = isObj(id.rating) ? id.rating : {}
  return {
    slug: str(id.fragrance_slug) || slug,
    publicId: str(id.public_id) || undefined,
    name: str(id.name) || str(pyr.fragrance_name) || str(acc.fragrance_name),
    brand: str(id.brand_name),
    brandSlug: str(id.brand_slug) || undefined,
    year: num(id.release_year),
    description: str(id.description) || undefined,
    gender: score(id.gender),
    rating: num(rating.score),
    ratingVotes: num(rating.n_records),
    longevity: score(perf.longevity),
    sillage: score(perf.sillage),
    projection: score(perf.projection),
    seasons,
    night: score(perf.time_of_day),
    accords: (Array.isArray(acc.accords) ? acc.accords : [])
      .filter(isObj)
      .map((a) => ({ name: str(a.name), pct: num(a.percentage) ?? Math.round((num(a.score) ?? 0) * 100) }))
      .filter((a) => a.name),
    notes: { top: strs(pyr.top), heart: strs(pyr.middle ?? pyr.heart), base: strs(pyr.base) },
    remindsOf: (Array.isArray(rem.reminds_of) ? rem.reminds_of : [])
      .filter(isObj)
      .map((r) => ({ slug: str(r.fragrance_slug), name: str(r.name), ratio: num(r.like_ratio) ?? 0 }))
      .filter((r) => r.slug && r.name),
    priceValue: score(o.price_value),
  }
}

// ---------- API usate dall'app ----------

export async function search(apiKey: string, query: string, limit = 10): Promise<SearchHit[]> {
  const d = await callTool(apiKey, 'search_fragrances', { query, limit })
  return (Array.isArray(d.results) ? d.results : []).filter(isObj).map(normalizeHit).filter((h): h is SearchHit => !!h)
}

export const PROFILE_SECTIONS = ['identity', 'performance', 'note_pyramid', 'accords', 'reminds_of', 'price_value']

export async function getProfile(apiKey: string, slug: string): Promise<CatalogProfile> {
  const d = await callTool(apiKey, 'get_fragrance_profile', { fragrance_slug: slug, sections: PROFILE_SECTIONS })
  const p = normalizeProfile(slug, d)
  if (!p.name) throw new CatalogError('Profilo vuoto dal catalogo.', JSON.stringify(d).slice(0, 300))
  return p
}

export interface FilteredQuery {
  notes?: string[]
  accords?: string[]
  gender?: 'male' | 'female' | 'unisex'
  season?: 'spring' | 'summer' | 'fall' | 'winter'
  exclude?: string[]
  minVotes?: number
  sortBy?: 'rating' | 'season' | 'engagement'
  /** Categorie minime del catalogo. */
  minSillage?: 'moderate' | 'strong' | 'enormous'
  minLongevity?: 'moderate' | 'long_lasting' | 'eternal'
}

export async function searchFiltered(apiKey: string, q: FilteredQuery): Promise<SearchHit[]> {
  const args: Record<string, unknown> = { result_limit: 10, min_rating_votes: q.minVotes ?? 300, sort_by: q.sortBy ?? 'rating' }
  if (q.notes?.length) args.notes = q.notes
  if (q.accords?.length) args.accords = q.accords
  if (q.gender) args.filter_gender = q.gender
  if (q.season) {
    args.filter_season = q.season
    args.min_season_category = 'good'
  }
  if (q.exclude?.length) args.exclude_slugs = q.exclude
  if (q.minSillage) args.min_sillage_category = q.minSillage
  if (q.minLongevity) args.min_longevity_category = q.minLongevity
  const d = await callTool(apiKey, 'search_fragrances_filtered', args)
  return (Array.isArray(d.results) ? d.results : []).filter(isObj).map(normalizeHit).filter((h): h is SearchHit => !!h)
}

export type OccasionKey = 'office' | 'date_night' | 'signature' | 'sport' | 'cozy' | 'summer_day' | 'winter_evening' | 'fresh'

/** Shortlist del catalogo per un'occasione (lavoro, serata…). */
export async function recommendOccasion(
  apiKey: string,
  occasion: OccasionKey,
  opts: { owned: string[]; gender?: 'male' | 'female'; season?: 'spring' | 'summer' | 'fall' | 'winter' },
): Promise<SearchHit[]> {
  const args: Record<string, unknown> = { intent: 'occasion', occasion, owned_slugs: opts.owned.slice(0, 60) }
  if (opts.gender) args.filter_gender = opts.gender
  if (opts.season) args.filter_season = opts.season
  const d = await callTool(apiKey, 'recommend', args)
  return (Array.isArray(d.picks) ? d.picks : []).filter(isObj).map(normalizeHit).filter((h): h is SearchHit => !!h)
}

export async function recommendNext(apiKey: string, owned: string[], gender?: 'male' | 'female', season?: 'spring' | 'summer' | 'fall' | 'winter'): Promise<{ summary: string; picks: SearchHit[] }> {
  const args: Record<string, unknown> = { intent: 'next_bottle', owned_slugs: owned.slice(0, 60) }
  if (gender) args.filter_gender = gender
  if (season) args.filter_season = season
  const d = await callTool(apiKey, 'recommend', args)
  const picks = (Array.isArray(d.picks) ? d.picks : []).filter(isObj).map(normalizeHit).filter((h): h is SearchHit => !!h)
  return { summary: str(d.summary), picks }
}

/** Verifica la chiave con una ricerca reale. */
export async function testKey(apiKey: string): Promise<SearchHit[]> {
  sessionId = null
  return search(apiKey, 'Aventus', 3)
}

// ---------- foto dal negozio ScentRev (pubblico, senza chiave, catalogo ridotto) ----------

const slugify = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Cerca la foto del flacone nel negozio ScentRev; null se non c'è o il nome non coincide. */
export async function shopImage(name: string, brand: string): Promise<string | null> {
  try {
    const res = await fetch(`${SHOP_SEARCH}?q=${encodeURIComponent(name)}&limit=5`, { signal: AbortSignal.timeout(12000) })
    if (!res.ok) {
      log('foto negozio', false, `HTTP ${res.status}`)
      return null
    }
    const list = (await res.json()) as Obj[]
    const want = slugify(name)
    const b = slugify(brand).split('-')[0]
    for (const it of Array.isArray(list) ? list : []) {
      const n = slugify(str(it.name)).replace(new RegExp(`^${b}-`), '')
      const ib = slugify(str(it.brand_name) || str(it.brand))
      const img = str(it.primary_image_url) || str(it.image_url)
      if (img.startsWith('https://') && n === want.replace(new RegExp(`^${b}-`), '') && ib.includes(b)) return img
    }
  } catch (e) {
    log('foto negozio', false, (e as Error).message)
  }
  return null
}
