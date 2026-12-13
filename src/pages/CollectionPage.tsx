import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { isReal } from '../domain/stats'
import { importCollection } from '../domain/importCollection'
import { needsCatalog } from '../services/enrich'
import { EnrichSheet } from '../components/EnrichSheet'
import { Bottle, Button, Chips, Empty, PageHeader, PlusButton, Sheet, StatusBadge } from '../components/ui'

const FILTERS = ['tutti', 'posseduti', 'in arrivo', 'archivio'] as const
type Filter = (typeof FILTERS)[number]

export default function CollectionPage() {
  const { data, dispatch } = useStore()
  const [filter, setFilter] = useState<Filter>('tutti')
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [enrich, setEnrich] = useState(false)
  const pending = data.perfumes.filter(needsCatalog).length
  const fileRef = useRef<HTMLInputElement>(null)

  const all = data.perfumes.filter(isReal)
  const list = all
    .filter((p) => {
      if (filter === 'posseduti') return p.status === 'posseduto'
      if (filter === 'in arrivo') return p.status === 'in_arrivo'
      if (filter === 'archivio') return p.status === 'finito' || p.status === 'venduto'
      return true
    })
    .filter((p) => {
      const s = q.trim().toLowerCase()
      if (!s) return true
      return [p.brand, p.name, ...p.notes.top, ...p.notes.heart, ...p.notes.base, ...p.families].some((x) => x.toLowerCase().includes(s))
    })
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))

  const owned = all.filter((p) => p.status === 'posseduto').length

  async function onFile(f: File) {
    try {
      const r = importCollection(data, await f.text())
      dispatch({ type: 'load', data: r.data })
      setMsg(
        `Importati ${r.added} profumi${r.updated ? `, aggiornati ${r.updated}` : ''}${r.logsAdded ? `, ${r.logsAdded} voci di diario` : ''}.`,
      )
      // subito dopo l'import, note e famiglie arrivano dal catalogo
      setTimeout(() => setEnrich(true), 50)
    } catch (e) {
      setMsg((e as Error).message)
    }
    setMenu(false)
  }

  return (
    <div className="rise">
      <PageHeader eyebrow={all.length ? `${owned} posseduti · ${all.length} in totale` : 'La tua collezione'} title="Collezione" action={<PlusButton label="Aggiungi" onClick={() => setMenu(true)} />} />

      {msg && (
        <p className="card mb-4 p-4 text-[15px] text-gold-soft" onClick={() => setMsg(null)}>
          {msg}
        </p>
      )}

      {pending > 0 && all.length > 0 && (
        <button onClick={() => setEnrich(true)} className="card mb-4 flex w-full items-center gap-4 p-4 text-left">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold/15 text-[20px] text-gold">✦</span>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold">Completa dal catalogo</p>
            <p className="text-[15px] text-muted">{pending === 1 ? '1 profumo senza note confermate' : `${pending} profumi senza note confermate`}</p>
          </div>
          <span className="text-[22px] text-faint">›</span>
        </button>
      )}

      {all.length > 0 && (
        <>
          <input className="field mb-3" placeholder="Cerca per nome, brand o nota" value={q} onChange={(e) => setQ(e.target.value)} />
          <Chips options={FILTERS} value={filter} onChange={setFilter} />
        </>
      )}

      {all.length === 0 ? (
        <Empty
          title="Inizia la collezione"
          text="Importa il file con i tuoi profumi, cercali nel catalogo o aggiungili a mano."
          action={
            <div className="flex flex-col gap-2">
              <Button onClick={() => fileRef.current?.click()}>Importa da file</Button>
              <Link to="/catalogo">
                <Button variant="secondary" className="w-full">
                  Cerca nel catalogo
                </Button>
              </Link>
            </div>
          }
        />
      ) : list.length === 0 ? (
        <div className="mt-4">
          <Empty title="Nessun risultato" text="Prova un altro filtro o una ricerca diversa." />
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3">
          {list.map((p) => {
            const pct = p.bottleMl && p.mlEstimated != null ? Math.min(100, (p.mlEstimated / p.bottleMl) * 100) : null
            return (
              <Link key={p.id} to={`/profumo/${p.id}`} className="card flex flex-col p-2.5 pb-4 transition-transform active:scale-[0.98]">
                <div className="relative aspect-square">
                  <Bottle perfume={p} fill round={18} />
                  <div className="absolute right-2 top-2 flex flex-col items-end gap-1.5">
                    {p.rating != null && (
                      <span className="liquid-glass grid h-9 min-w-9 place-items-center rounded-full px-2 text-[16px] font-bold">{p.rating}</span>
                    )}
                    <StatusBadge perfume={p} />
                  </div>
                </div>
                <div className="px-1.5">
                <p className="mt-3 truncate text-[14px] text-muted">{p.brand}</p>
                <p className="mt-0.5 line-clamp-2 min-h-[2.5em] text-[17px] font-semibold leading-snug">{p.name}</p>
                <p className="mt-2 text-[14px] text-muted cap-first">
                  {[p.concentration, p.families[0]].filter(Boolean).join(' · ') || 'Profilo da completare'}
                </p>
                <div className="mt-3 h-[2px] overflow-hidden rounded-full bg-faint/50">
                  {pct != null && <div className={pct < 15 ? 'h-full bg-warn' : 'h-full bg-gold/80'} style={{ width: `${pct}%` }} />}
                </div>
                <p className="mt-1.5 text-[13px] text-muted tabular-nums">
                  {pct != null ? `${Math.round(p.mlEstimated ?? 0)} / ${p.bottleMl} ml` : 'Formato da inserire'}
                </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />

      {enrich && <EnrichSheet onClose={() => setEnrich(false)} />}

      <Sheet open={menu} onClose={() => setMenu(false)} title="Aggiungi">
        <div className="space-y-2">
          <Link to="/profumo/nuovo" className="card block p-5">
            <p className="text-[19px] font-semibold">A mano</p>
            <p className="mt-1 text-[15px] text-muted">Compila tu i dati, con l'aiuto di "Incolla da Fragrantica".</p>
          </Link>
          <Link to="/catalogo" className="card block p-5">
            <p className="text-[19px] font-semibold">Dal catalogo</p>
            <p className="mt-1 text-[15px] text-muted">Cerca tra oltre 126.000 profumi, note e accordi inclusi.</p>
          </Link>
          <button onClick={() => fileRef.current?.click()} className="card block w-full p-5 text-left">
            <p className="text-[19px] font-semibold">Importa da file</p>
            <p className="mt-1 text-[15px] text-muted">Un file JSON con la tua collezione o un backup dell'app. I profumi già presenti vengono aggiornati.</p>
          </button>
        </div>
      </Sheet>
    </div>
  )
}
