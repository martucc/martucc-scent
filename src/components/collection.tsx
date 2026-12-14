// Pezzi condivisi per gestire la collezione: import da file, aggiunta dal catalogo, scelta della versione giusta.
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Perfume } from '../domain/types'
import { importCollection } from '../domain/importCollection'
import { fromSimple } from '../domain/importCollection'
import { useStore } from '../state/store'
import { useCatalogJob, type JobRow } from '../state/catalogJob'
import { linkPerfume } from '../services/enrich'
import { CatalogError, search, type SearchHit } from '../services/scentrev'
import { Button, PerfumeArt, Sheet, Spinner, cx } from './ui'

/** Input file nascosto + funzione per aprirlo. Dopo l'import parte subito la ricerca nel catalogo. */
export function useImportFile(onDone?: (msg: string) => void) {
  const { data, dispatch } = useStore()
  const { start } = useCatalogJob()
  const ref = useRef<HTMLInputElement>(null)
  const input = (
    <input
      ref={ref}
      type="file"
      accept="application/json,.json,text/plain"
      hidden
      onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        try {
          const r = importCollection(data, await f.text())
          dispatch({ type: 'load', data: { ...r.data, onboarded: true } })
          onDone?.(`Importati ${r.added} profumi${r.updated ? `, aggiornati ${r.updated}` : ''}. Ora li cerco nel catalogo.`)
          setTimeout(() => start(), 150)
        } catch (err) {
          onDone?.((err as Error).message)
        }
      }}
    />
  )
  return { open: () => ref.current?.click(), input }
}

const OUTCOME: Record<JobRow['outcome'], { icon: string; cls: string }> = {
  trovato: { icon: '✓', cls: 'bg-good/15 text-good' },
  da_scegliere: { icon: '?', cls: 'bg-warn/15 text-warn' },
  non_trovato: { icon: '–', cls: 'bg-surface-2 text-muted' },
  errore: { icon: '!', cls: 'bg-bad/15 text-bad' },
  in_corso: { icon: '', cls: '' },
  in_coda: { icon: '', cls: 'bg-surface-2' },
}

/** Avanzamento e risultato della ricerca nel catalogo, profumo per profumo. */
export function JobCard() {
  const { job, dismiss, start } = useCatalogJob()
  const [open, setOpen] = useState(true)
  if (!job.rows.length) return null
  const done = job.rows.filter((r) => r.outcome !== 'in_coda' && r.outcome !== 'in_corso')
  const count = (o: JobRow['outcome']) => job.rows.filter((r) => r.outcome === o).length
  const pct = Math.round((done.length / job.rows.length) * 100)
  return (
    <div className="card mb-5 p-5">
      <div className="flex items-center gap-3">
        {job.running ? <Spinner /> : <span className={cx('grid h-7 w-7 place-items-center rounded-full text-[15px] font-bold', job.fatal ? 'bg-bad/15 text-bad' : 'bg-good/15 text-good')}>{job.fatal ? '!' : '✓'}</span>}
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-semibold">{job.running ? 'Cerco i profumi nel catalogo' : job.fatal ? 'Ricerca interrotta' : 'Ricerca completata'}</p>
          <p className="text-[15px] text-muted">
            {job.running
              ? `${done.length} di ${job.rows.length}`
              : [count('trovato') && `${count('trovato')} trovati`, count('da_scegliere') && `${count('da_scegliere')} da scegliere`, count('non_trovato') && `${count('non_trovato')} non trovati`, count('errore') && `${count('errore')} errori`]
                  .filter(Boolean)
                  .join(' · ')}
          </p>
        </div>
        {!job.running && (
          <button onClick={dismiss} className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-[13px] font-bold text-muted" aria-label="Chiudi">
            ✕
          </button>
        )}
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={cx('h-full rounded-full transition-all duration-500', job.fatal ? 'bg-bad' : 'bg-gold')} style={{ width: `${pct}%` }} />
      </div>
      {job.fatal && (
        <div className="mt-4 rounded-2xl bg-bad/10 p-4 text-[15px] leading-relaxed">
          <p className="font-semibold text-bad">{job.fatal}</p>
          <p className="mt-1 text-muted">I dettagli tecnici sono in Profilo → Diagnostica.</p>
          <Button variant="secondary" className="mt-3 w-full py-2.5 text-[15px]" onClick={() => start()}>
            Riprova
          </Button>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="mt-4 text-[15px] font-semibold text-gold">
        {open ? 'Nascondi dettagli' : 'Mostra dettagli'}
      </button>
      {open && (
        <div className="mt-2 divide-y divide-line">
          {job.rows.map((r) => (
            <div key={r.id} className="flex items-center gap-3 py-2.5">
              <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] font-bold', OUTCOME[r.outcome].cls)}>
                {r.outcome === 'in_corso' ? <Spinner className="h-4 w-4" /> : OUTCOME[r.outcome].icon}
              </span>
              <span className="min-w-0 flex-1 truncate text-[16px]">{r.name}</span>
              <span className="max-w-[45%] truncate text-right text-[14px] text-muted">{r.outcome === 'trovato' ? 'Trovato' : r.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function HitRow({ hit, onPick, busy }: { hit: SearchHit; onPick: () => void; busy: boolean }) {
  const brand = hit.brand ?? (hit.brandSlug ?? hit.slug).split('-').slice(0, 2).join(' ')
  return (
    <button onClick={onPick} disabled={busy} className="flex w-full items-center gap-3 rounded-2xl bg-surface px-3 py-3 text-left transition-transform active:scale-[0.98] disabled:opacity-50">
      <PerfumeArt name={hit.name} brand={brand} hue="#8ec5ff" size={44} radius={12} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-semibold">{hit.name}</p>
        <p className="truncate text-[14px] capitalize text-muted">{hit.brand ?? hit.slug.replace(/-/g, ' ')}</p>
      </div>
      <span className="text-[20px] text-faint">›</span>
    </button>
  )
}

/** Cerca nel catalogo per nome. */
function useCatalogSearch() {
  const { data } = useStore()
  const key = data.settings?.scentrevKey ?? ''
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(q: string) {
    if (!q.trim()) return
    setLoading(true)
    setError(null)
    try {
      setHits(await search(key, q.trim()))
    } catch (e) {
      setError(e instanceof CatalogError ? e.message : (e as Error).message)
      setHits(null)
    } finally {
      setLoading(false)
    }
  }
  return { key, hits, loading, error, run }
}

function SearchBox({ initial, onSearch, loading }: { initial?: string; onSearch: (q: string) => void; loading: boolean }) {
  const [q, setQ] = useState(initial ?? '')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(q)
      }}
      className="flex gap-2"
    >
      <input className="field flex-1" placeholder="Es. Le Male Elixir" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={!initial} />
      <Button className="px-5 py-3" disabled={loading}>
        {loading ? <Spinner className="h-4 w-4 border-black/30 border-t-black" /> : 'Cerca'}
      </Button>
    </form>
  )
}

/** Aggiungi un profumo: cerca nel catalogo e tocca quello giusto. */
export function AddSheet({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: () => void }) {
  const { dispatch } = useStore()
  const nav = useNavigate()
  const s = useCatalogSearch()
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function pick(hit: SearchHit) {
    setBusy(hit.slug)
    setErr(null)
    const base: Perfume = { ...fromSimple({ brand: hit.brand ?? '', name: hit.name, status: 'owned' }), id: `p-${hit.slug}-${Date.now().toString(36)}` }
    try {
      const p = await linkPerfume(s.key, base, hit, 'scelto')
      dispatch({ type: 'upsertPerfume', perfume: { ...p, brand: p.catalog?.profile.brand || p.brand } })
      dispatch({ type: 'patch', patch: { onboarded: true } })
      onClose()
      nav(`/profumo/${p.id}`)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Aggiungi un profumo">
      {!s.key ? (
        <p className="mb-4 rounded-2xl bg-warn/10 p-4 text-[15px] leading-relaxed">Per cercare nel catalogo serve la chiave ScentRev: la inserisci in Profilo → Catalogo.</p>
      ) : (
        <>
          <SearchBox onSearch={s.run} loading={s.loading} />
          {(s.error || err) && <p className="mt-3 text-[15px] text-bad">{s.error || err}</p>}
          <div className="mt-4 space-y-2">
            {s.hits?.length === 0 && <p className="py-4 text-center text-[16px] text-muted">Nessun risultato. Prova con meno parole.</p>}
            {s.hits?.map((h) => (
              <HitRow key={h.slug} hit={h} busy={!!busy} onPick={() => pick(h)} />
            ))}
          </div>
          {busy && (
            <p className="mt-4 flex items-center gap-2 text-[15px] text-muted">
              <Spinner className="h-4 w-4" /> Scarico note, accordi e durata…
            </p>
          )}
        </>
      )}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button variant="secondary" className="text-[15px]" onClick={onImport}>
          Importa file
        </Button>
        <Button
          variant="secondary"
          className="text-[15px]"
          onClick={() => {
            onClose()
            nav('/profumo/nuovo')
          }}
        >
          A mano
        </Button>
      </div>
    </Sheet>
  )
}

/** Per un profumo non abbinato: scegli la versione giusta tra quelle trovate, o cerca di nuovo. */
export function ChooseSheet({ perfume, onClose }: { perfume: Perfume; onClose: () => void }) {
  const { dispatch } = useStore()
  const s = useCatalogSearch()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const options = s.hits ?? perfume.match?.options ?? []

  async function pick(hit: SearchHit) {
    setBusy(true)
    setErr(null)
    try {
      const p = await linkPerfume(s.key, perfume, hit, 'scelto')
      const { id, ...patch } = p
      dispatch({ type: 'patchPerfume', id, patch })
      onClose()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onClose={onClose} title={perfume.name}>
      <p className="mb-4 text-[16px] leading-relaxed text-muted">
        {perfume.match?.status === 'da_scegliere'
          ? 'Nel catalogo ci sono più versioni con questo nome. Tocca quella che hai tu.'
          : perfume.match?.status === 'errore'
            ? `La ricerca non è andata a buon fine: ${perfume.match.error}`
            : 'Non l’ho trovato con questo nome. Prova a cercarlo in un altro modo.'}
      </p>
      <SearchBox initial={`${perfume.brand} ${perfume.name}`} onSearch={s.run} loading={s.loading} />
      {(s.error || err) && <p className="mt-3 text-[15px] text-bad">{s.error || err}</p>}
      <div className="mt-4 space-y-2">
        {options.map((h) => (
          <HitRow key={h.slug} hit={h} busy={busy} onPick={() => pick(h)} />
        ))}
      </div>
      {busy && (
        <p className="mt-4 flex items-center gap-2 text-[15px] text-muted">
          <Spinner className="h-4 w-4" /> Scarico la scheda…
        </p>
      )}
    </Sheet>
  )
}

/** Stato del collegamento al catalogo di un profumo, in una parola. */
export function catalogState(p: Perfume): 'ok' | 'scegli' | 'manca' | 'errore' {
  if (p.catalog) return 'ok'
  if (p.match?.status === 'da_scegliere') return 'scegli'
  if (p.match?.status === 'errore') return 'errore'
  return 'manca'
}
