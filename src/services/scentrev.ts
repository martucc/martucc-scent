/**
 * CATALOGO PROFUMI — ScentRev (https://mcp.scentrev.com)
 *
 * Usa l'endpoint MCP documentato (https://api.scentrev.com/mcp/, JSON-RPC su HTTP)
 * con la chiave personale di Martucc, salvata solo sul telefono.
 * Piano gratuito: 300 chiamate al giorno, 1.500 a settimana. Le liste tornano al massimo 10 righe.
 *
 * Il formato esatto delle risposte non è pubblicato, quindi la normalizzazione qui sotto
 * è tollerante: cerca i campi più comuni (name, brand, notes_top, accords…) e,
 * se non li trova, mostra il testo grezzo restituito dal servizio.
 * Su Android le chiamate passano da CapacitorHttp (nativo), quindi niente problemi di CORS.
 */

const ENDPOINT = 'https://api.scentrev.com/mcp/'

export interface CatalogItem {
  id: string
  name: string
  brand: string
  year?: number
  gender?: string
  rating?: number
  notes: { top: string[]; heart: string[]; base: string[] }
  accords: { name: string; strength?: number }[]
  /** Metriche community normalizzate 0-1, se il servizio le fornisce. */
  longevity?: number
  sillage?: number
  /** Stagioni con punteggio 0-1 (chiavi in inglese o italiano). */
  seasonality?: Record<string, number>
  /** URL dell'immagine del flacone, se il servizio la fornisce. */
  image?: string
  /** Testo libero del servizio, mostrato se i campi strutturati mancano. */
  raw?: string
}

export class CatalogError extends Error {}

let sessionId: string | null = null
let sessionKey: string | null = null
let rpcId = 1

async function rpc(apiKey: string, method: string, params?: unknown, notification = false): Promise<unknown> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${apiKey}`,
  }
  if (sessionId) headers['Mcp-Session-Id'] = sessionId
  const body = notification ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: rpcId++, method, params }
  let res: Response
  try {
    res = await fetch(ENDPOINT, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
  } catch {
    throw new CatalogError('Catalogo non raggiungibile: controlla la connessione.')
  }
  if (res.status === 401 || res.status === 403) throw new CatalogError('Chiave ScentRev non valida o revocata.')
  if (res.status === 429) throw new CatalogError('Limite giornaliero di ScentRev raggiunto (300 ricerche). Riprova domani.')
  if (!res.ok && res.status !== 202) throw new CatalogError(`ScentRev ha risposto con errore ${res.status}.`)
  const sid = res.headers.get('Mcp-Session-Id')
  if (sid) sessionId = sid
  if (notification) return null

  const text = await res.text()
  const json = parseRpcPayload(text)
  if (json?.error) throw new CatalogError(json.error.message ?? 'Errore del catalogo')
  return json?.result
}

/** La risposta può essere JSON semplice o uno stream SSE con righe "data: {...}". */
export function parseRpcPayload(text: string): { result?: unknown; error?: { message?: string } } | null {
  const t = text.trim()
  if (!t) return null
  if (t.startsWith('{')) return JSON.parse(t)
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
    clientInfo: { name: 'martucc-scent', version: '0.2.0' },
  })
  await rpc(apiKey, 'notifications/initialized', undefined, true)
}

/** Chiama un tool MCP e restituisce il contenuto: JSON se possibile, altrimenti testo. */
export async function callTool(apiKey: string, name: string, args: Record<string, unknown>): Promise<unknown> {
  await ensureSession(apiKey)
  let result: unknown
  try {
    result = await rpc(apiKey, 'tools/call', { name, arguments: args })
  } catch (e) {
    // sessione scaduta: riprova una volta da capo
    if (e instanceof CatalogError && /404|sessione/i.test(e.message)) {
      sessionId = null
      await ensureSession(apiKey)
      result = await rpc(apiKey, 'tools/call', { name, arguments: args })
    } else throw e
  }
  return unwrapToolResult(result)
}

export function unwrapToolResult(result: unknown): unknown {
  const r = result as { structuredContent?: unknown; content?: { type: string; text?: string }[]; isError?: boolean }
  if (r?.isError) {
    const msg = r.content?.map((c) => c.text).join(' ') || 'Errore del catalogo'
    throw new CatalogError(msg)
  }
  if (r?.structuredContent) return r.structuredContent
  const text = r?.content?.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('\n') ?? ''
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// ---------- normalizzazione tollerante ----------

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function pick(o: Obj, ...keys: string[]): unknown {
  for (const k of keys) {
    if (o[k] != null && o[k] !== '') return o[k]
    // chiavi annidate "a.b"
    if (k.includes('.')) {
      const v = k.split('.').reduce<unknown>((acc, part) => (isObj(acc) ? acc[part] : undefined), o)
      if (v != null && v !== '') return v
    }
  }
  return undefined
}

function str(v: unknown): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  if (isObj(v)) return str(pick(v, 'name', 'label', 'title'))
  return ''
}

function strList(v: unknown): string[] {
  if (!v) return []
  if (typeof v === 'string') return v.split(',').map((s) => s.trim()).filter(Boolean)
  if (Array.isArray(v)) return v.map(str).filter(Boolean)
  return []
}

/** Trova l'array di risultati dentro una risposta di ricerca. */
export function findList(data: unknown): Obj[] {
  if (Array.isArray(data)) return data.filter(isObj)
  if (isObj(data)) {
    for (const k of ['results', 'fragrances', 'items', 'data', 'matches', 'rows']) {
      const v = data[k]
      if (Array.isArray(v)) return v.filter(isObj)
    }
  }
  return []
}

export function normalizeItem(o: Obj): CatalogItem {
  const pyramid = pick(o, 'note_pyramid', 'notes', 'pyramid')
  const p = isObj(pyramid) ? pyramid : {}
  const accordsRaw = pick(o, 'accords', 'main_accords', 'accord_breakdown')
  const accords: CatalogItem['accords'] = Array.isArray(accordsRaw)
    ? accordsRaw
        .map((a) =>
          isObj(a)
            ? { name: str(pick(a, 'name', 'accord', 'label')), strength: Number(pick(a, 'percentage', 'percent', 'value', 'score')) || undefined }
            : { name: str(a) },
        )
        .filter((a) => a.name)
    : isObj(accordsRaw)
      ? Object.entries(accordsRaw).map(([name, v]) => ({ name, strength: Number(v) || undefined }))
      : []
  const ratingRaw = pick(o, 'rating', 'rating_score', 'stars', 'appreciation.score')
  const rating = typeof ratingRaw === 'number' ? (ratingRaw <= 1 ? ratingRaw * 5 : ratingRaw) : undefined
  return {
    id: str(pick(o, 'slug', 'id', 'fragrance_id', 'uuid')) || `${str(pick(o, 'brand'))}-${str(pick(o, 'name'))}`,
    name: str(pick(o, 'name', 'title', 'fragrance', 'fragrance_name')),
    brand: str(pick(o, 'brand', 'brand_name', 'house', 'designer')),
    year: Number(pick(o, 'year', 'release_year', 'launch_year')) || undefined,
    gender: str(pick(o, 'gender', 'gender_lean')) || undefined,
    rating,
    notes: {
      top: strList(pick(o, 'notes_top', 'top_notes') ?? pick(p, 'top', 'top_notes')),
      heart: strList(pick(o, 'notes_middle', 'middle_notes', 'heart_notes') ?? pick(p, 'middle', 'heart', 'middle_notes')),
      base: strList(pick(o, 'notes_base', 'base_notes') ?? pick(p, 'base', 'base_notes')),
    },
    accords,
    longevity: metric(pick(o, 'longevity', 'performance.longevity', 'wear.longevity')),
    sillage: metric(pick(o, 'sillage', 'projection', 'performance.sillage', 'performance.projection', 'wear.sillage')),
    seasonality: seasons(pick(o, 'seasonality', 'seasons', 'performance.seasonality', 'wear.seasonality')),
    image: imageUrl(pick(o, 'image_url', 'image', 'imageUrl', 'thumbnail', 'thumbnail_url', 'picture', 'photo', 'bottle_image', 'images', 'media.image')),
  }
}

/** Primo URL https plausibile tra stringa, lista o oggetto { url }. */
function imageUrl(v: unknown): string | undefined {
  if (Array.isArray(v)) return v.map(imageUrl).find(Boolean)
  if (isObj(v)) return imageUrl(pick(v, 'url', 'src', 'large', 'medium', 'small', 'href'))
  return typeof v === 'string' && /^https:\/\//i.test(v.trim()) ? v.trim() : undefined
}

/** Metrica 0-1: numero diretto o oggetto { score }. Valori 0-5 o 0-10 vengono riportati a 0-1. */
function metric(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : isObj(v) ? Number(pick(v, 'score', 'value')) : NaN
  if (!Number.isFinite(n)) return undefined
  if (n > 1 && n <= 5) return n / 5
  if (n > 5 && n <= 10) return n / 10
  return n >= 0 && n <= 1 ? n : undefined
}

function seasons(v: unknown): Record<string, number> | undefined {
  if (!isObj(v)) return undefined
  const out: Record<string, number> = {}
  for (const [k, raw] of Object.entries(v)) {
    const m = metric(raw)
    if (m != null) out[k.toLowerCase()] = m
  }
  return Object.keys(out).length ? out : undefined
}

// ---------- API usate dall'app ----------

export async function searchCatalog(apiKey: string, query: string): Promise<CatalogItem[]> {
  const data = await callTool(apiKey, 'search_fragrances', { query, limit: 10 })
  const list = findList(data)
  if (list.length) return list.map(normalizeItem).filter((i) => i.name)
  if (typeof data === 'string' && data.trim()) {
    return [{ id: `raw-${query}`, name: query, brand: '', notes: { top: [], heart: [], base: [] }, accords: [], raw: data }]
  }
  return []
}

/** Profilo completo: identità + piramide + accordi. Un'unica chiamata se il servizio la supporta. */
export async function getProfile(apiKey: string, item: CatalogItem): Promise<CatalogItem> {
  const ref = item.id && !item.id.startsWith('raw-') ? item.id : `${item.brand} ${item.name}`.trim()
  const data = await callTool(apiKey, 'get_fragrance_profile', { fragrance: ref, slug: ref, query: ref })
  if (isObj(data)) {
    const inner = isObj(data.fragrance) ? { ...data, ...data.fragrance } : data
    const full = normalizeItem(inner)
    return {
      ...item,
      ...Object.fromEntries(Object.entries(full).filter(([, v]) => v !== undefined && v !== '')),
      notes: {
        top: full.notes.top.length ? full.notes.top : item.notes.top,
        heart: full.notes.heart.length ? full.notes.heart : item.notes.heart,
        base: full.notes.base.length ? full.notes.base : item.notes.base,
      },
      accords: full.accords.length ? full.accords : item.accords,
    }
  }
  return { ...item, raw: typeof data === 'string' ? data : item.raw }
}

export async function testKey(apiKey: string): Promise<number> {
  sessionId = null
  const r = await searchCatalog(apiKey, 'Le Male Le Parfum')
  return r.length
}
