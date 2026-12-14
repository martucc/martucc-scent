import type { AppData, Concentration, Perfume, PerfumeStatus } from './types'

/**
 * IMPORT COLLEZIONE da file JSON. Accetta tre formati:
 * 1. backup completo dell'app (Statistiche → Esporta): profumi + diario;
 * 2. file collezione dell'app: { perfumes: Perfume[] };
 * 3. elenco semplice: { perfumes: [{ brand, name, concentration, sizeMl, remainingMl, pricePaidEur, purchasedAt, status, catalogSearchQuery, matchWarning }] }.
 * I profumi con lo stesso id vengono aggiornati, gli altri aggiunti. Nessun campo viene inventato.
 */

export interface ImportOutcome {
  data: AppData
  added: number
  updated: number
  logsAdded: number
}

const CONC: Record<string, Concentration> = {
  cologne: 'Cologne', 'eau de cologne': 'Cologne',
  edt: 'EDT', 'eau de toilette': 'EDT',
  edp: 'EDP', 'eau de parfum': 'EDP', 'edp intense': 'EDP', 'eau de parfum intense': 'EDP',
  parfum: 'Parfum', 'le parfum': 'Parfum', extrait: 'Extrait', 'extrait de parfum': 'Extrait',
  elixir: 'Elixir',
}
const STATUS: Record<string, PerfumeStatus> = {
  owned: 'posseduto', posseduto: 'posseduto',
  incoming: 'in_arrivo', in_arrivo: 'in_arrivo', 'in arrivo': 'in_arrivo',
  finished: 'finito', finito: 'finito', empty: 'finito',
  sold: 'venduto', venduto: 'venduto',
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() && !isNaN(Number(v)) ? Number(v) : null)
const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function isAppPerfume(o: Obj): boolean {
  return 'families' in o && 'notes' in o && 'bottleMl' in o
}

export function fromSimple(o: Obj): Perfume {
  const brand = String(o.brand ?? '').trim()
  const name = String(o.name ?? '').trim()
  const concRaw = typeof o.concentration === 'string' ? o.concentration.trim().toLowerCase() : ''
  return {
    id: typeof o.id === 'string' && o.id ? o.id : slug(`${brand}-${name}`),
    brand,
    name,
    concentration: CONC[concRaw] ?? null,
    bottleMl: num(o.sizeMl ?? o.bottleMl),
    mlEstimated: num(o.remainingMl ?? o.mlEstimated),
    notes: { top: [], heart: [], base: [] },
    families: [],
    seasons: [],
    occasions: [],
    longevity: 3,
    projection: 3,
    character: '',
    pricePaid: num(o.pricePaidEur ?? o.pricePaid),
    shop: typeof o.shop === 'string' ? o.shop : '',
    purchaseDate: typeof (o.purchasedAt ?? o.purchaseDate) === 'string' ? String(o.purchasedAt ?? o.purchaseDate) : null,
    rating: num(o.rating),
    status: STATUS[String(o.status ?? 'owned').toLowerCase()] ?? 'posseduto',
    catalogQuery: typeof o.catalogSearchQuery === 'string' ? o.catalogSearchQuery : undefined,
    matchWarning: typeof o.matchWarning === 'string' ? o.matchWarning : undefined,
    profileEstimated: true,
  }
}

export function importCollection(current: AppData, text: string): ImportOutcome {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Il file non è un JSON valido.')
  }
  const list = Array.isArray(parsed) ? parsed : isObj(parsed) && Array.isArray(parsed.perfumes) ? parsed.perfumes : null
  if (!list) throw new Error('Nel file non trovo un elenco di profumi.')

  const incoming: Perfume[] = list
    .filter(isObj)
    .map((o) => (isAppPerfume(o) ? (o as unknown as Perfume) : fromSimple(o)))
    .filter((p) => p.brand && p.name)
  if (!incoming.length) throw new Error('Nessun profumo valido nel file (servono almeno brand e nome).')

  const byId = new Map(current.perfumes.map((p) => [p.id, p]))
  let added = 0
  let updated = 0
  for (const p of incoming) {
    const old = byId.get(p.id)
    if (old) updated++
    else added++
    // reimportare lo stesso file non deve cancellare scheda del catalogo e foto già trovate
    byId.set(p.id, old ? { ...old, ...p, catalog: p.catalog ?? old.catalog, image: p.image ?? old.image, notes: p.catalog ? p.notes : old.catalog ? old.notes : p.notes } : p)
  }

  let logs = current.logs
  let logsAdded = 0
  if (isObj(parsed) && Array.isArray(parsed.logs)) {
    const have = new Set(logs.map((l) => l.id))
    const extra = (parsed.logs as AppData['logs']).filter((l) => isObj(l) && l.id && !have.has(l.id))
    logsAdded = extra.length
    logs = [...logs, ...extra]
  }

  return { data: { ...current, perfumes: [...byId.values()], logs }, added, updated, logsAdded }
}
