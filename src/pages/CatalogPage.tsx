import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../state/store'
import { CatalogError, getProfile, searchCatalog, testKey, type CatalogItem } from '../services/scentrev'
import { accordToFamily } from '../domain/fragranticaImport'
import { offerLinks } from '../domain/insights'
import type { Family, Perfume } from '../domain/types'
import { BackButton } from './PerfumeDetailPage'
import { Bar, Button, Card, Empty, Label, Sheet, capFirst } from '../components/ui'

/** Converte un risultato del catalogo in una bozza per il form "Nuovo profumo". */
export function catalogToDraft(item: CatalogItem): Partial<Perfume> {
  const families: Family[] = []
  for (const a of item.accords) {
    const f = accordToFamily(a.name)
    if (f && !families.includes(f)) families.push(f)
  }
  return {
    brand: item.brand,
    name: item.name,
    notes: item.notes,
    families: families.slice(0, 3),
    ...(item.image ? { image: item.image } : {}),
  }
}

export default function CatalogPage() {
  const { data, dispatch } = useStore()
  const key = data.settings?.scentrevKey ?? ''
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [results, setResults] = useState<CatalogItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<CatalogItem | null>(null)
  const [showKey, setShowKey] = useState(!key)

  async function run(query: string) {
    if (!query.trim() || !key) return
    setLoading(true)
    setError(null)
    setParams({ q: query }, { replace: true })
    try {
      setResults(await searchCatalog(key, query.trim()))
    } catch (e) {
      setError(e instanceof CatalogError ? e.message : 'Errore inatteso nel catalogo.')
      setResults(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const initial = params.get('q')
    if (initial && key) void run(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return (
    <div className="rise">
      <BackButton />
      <header className="px-1 pb-4 pt-2">
        <p className="eyebrow mb-1">Oltre 126.000 profumi · ScentRev</p>
        <h1 className="display text-[34px]">Catalogo</h1>
      </header>

      {showKey || !key ? (
        <KeyCard
          current={key}
          onSave={(k) => {
            dispatch({ type: 'setSettings', settings: { scentrevKey: k } })
            setShowKey(false)
          }}
        />
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(q)
            }}
            className="flex gap-2"
          >
            <input className="field" placeholder="Cerca un profumo, un brand, una nota…" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button type="submit" className="shrink-0 px-4">
              {loading ? '…' : 'Cerca'}
            </Button>
          </form>
          <button onClick={() => setShowKey(true)} className="mt-2 px-1 text-[14px] text-muted">
            Chiave ScentRev impostata · modifica
          </button>

          {error && <p className="mt-4 rounded-2xl bg-bad/10 p-4 text-[15px] text-bad">{error}</p>}

          <div className="mt-4 space-y-2">
            {results?.length === 0 && <Empty title="Nessun risultato" text="Prova con il nome esatto o con il brand." />}
            {results?.map((r) => (
              <Card key={r.id} className="p-4" onClick={() => setOpen(r)}>
                <p className="text-[15px] text-muted">{r.brand}</p>
                <p className="text-[19px] font-semibold">{r.name}</p>
                <p className="mt-1 text-[14px] text-muted">
                  {[r.year, r.gender, r.rating ? `★ ${r.rating.toFixed(1)}` : null].filter(Boolean).join(' · ')}
                </p>
                {r.raw && <p className="mt-2 line-clamp-4 whitespace-pre-line text-[15px] text-text/75">{r.raw}</p>}
              </Card>
            ))}
          </div>
          {!results && !error && (
            <p className="mt-6 px-1 text-[15px] text-muted">
              Cerca un profumo per vederne note e accordi, e aggiungerlo alla collezione con un tocco. Il piano gratuito permette 300 ricerche al giorno.
            </p>
          )}
        </>
      )}

      {open && <CatalogSheet item={open} apiKey={key} onClose={() => setOpen(null)} />}
    </div>
  )
}

function KeyCard({ current, onSave }: { current: string; onSave: (k: string) => void }) {
  const [k, setK] = useState(current)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Card className="space-y-4">
      <p className="text-[15px] leading-relaxed text-text/85">
        Per consultare il catalogo serve una chiave gratuita ScentRev. Creala su <span className="text-gold">mcp.scentrev.com/keys</span> e incollala qui: resta salvata solo su questo telefono e non entra nei backup.
      </p>
      <div>
        <Label>Chiave (inizia con frag_live_)</Label>
        <input className="field font-mono text-[15px]" value={k} onChange={(e) => setK(e.target.value.trim())} placeholder="frag_live_…" autoCapitalize="off" autoCorrect="off" />
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={async () => {
            if (!k) return
            setBusy(true)
            setStatus(null)
            try {
              const n = await testKey(k)
              setStatus(n > 0 ? 'Funziona: catalogo raggiungibile.' : 'Collegato, ma la ricerca di prova non ha trovato risultati.')
            } catch (e) {
              setStatus(e instanceof Error ? e.message : 'Errore')
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Provo…' : 'Prova'}
        </Button>
        <Button className="flex-1" onClick={() => k && onSave(k)}>
          Salva
        </Button>
      </div>
      {status && <p className="text-[15px] text-gold">{status}</p>}
    </Card>
  )
}

function CatalogSheet({ item, apiKey, onClose }: { item: CatalogItem; apiKey: string; onClose: () => void }) {
  const [full, setFull] = useState<CatalogItem>(item)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const nav = useNavigate()
  const { data } = useStore()
  const owned = data.perfumes.find((p) => p.name.toLowerCase() === item.name.toLowerCase() && p.brand.toLowerCase() === item.brand.toLowerCase())

  useEffect(() => {
    let alive = true
    getProfile(apiKey, item)
      .then((r) => alive && setFull(r))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Errore'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [apiKey, item])

  const maxAccord = Math.max(1, ...full.accords.map((a) => a.strength ?? 0))

  return (
    <Sheet open onClose={onClose} title={full.name || 'Profumo'}>
      <p className="-mt-3 mb-4 text-[15px] text-muted">{full.brand}</p>
      {loading && <p className="text-[15px] text-muted">Carico note e accordi…</p>}
      {error && <p className="text-[15px] text-bad">{error}</p>}

      {full.accords.length > 0 && (
        <div className="mb-5">
          <Label>Accordi principali</Label>
          <div className="space-y-2">
            {full.accords.slice(0, 8).map((a) => (
              <div key={a.name} className="flex items-center gap-3 text-[15px]">
                <span className="w-28 shrink-0">{capFirst(a.name)}</span>
                <Bar value={a.strength ?? maxAccord} max={maxAccord} />
              </div>
            ))}
          </div>
        </div>
      )}

      {(['top', 'heart', 'base'] as const).map((k) =>
        full.notes[k].length ? (
          <div key={k} className="mb-4">
            <Label>{{ top: 'Testa', heart: 'Cuore', base: 'Fondo' }[k]}</Label>
            <div className="flex flex-wrap gap-2">
              {full.notes[k].map((n) => (
                <span key={n} className="rounded-full bg-surface-2 px-3.5 py-2 text-[15px] text-text/85">
                  {capFirst(n)}
                </span>
              ))}
            </div>
          </div>
        ) : null,
      )}

      {full.raw && !full.notes.top.length && !full.notes.heart.length && (
        <p className="mb-4 whitespace-pre-line text-[15px] leading-relaxed text-text/80">{full.raw}</p>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {offerLinks(`${full.brand} ${full.name}`).map((l) => (
          <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="rounded-full bg-surface-2 px-4 py-2 text-[15px] text-gold">
            {l.label} ↗
          </a>
        ))}
      </div>

      {owned ? (
        <Button variant="secondary" className="w-full" onClick={() => nav(`/profumo/${owned.id}`)}>
          È già nella tua collezione
        </Button>
      ) : (
        <Button className="w-full" onClick={() => nav('/profumo/nuovo', { state: { draft: catalogToDraft(full) } })}>
          Aggiungi alla collezione
        </Button>
      )}
    </Sheet>
  )
}
