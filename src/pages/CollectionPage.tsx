import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Perfume } from '../domain/types'
import { useStore } from '../state/store'
import { useCatalogJob } from '../state/catalogJob'
import { isReal } from '../domain/stats'
import { noteIt, accordIt } from '../domain/italian'
import { AddSheet, ChooseSheet, JobCard, catalogState, useImportFile } from '../components/collection'
import { Bottle, Button, Chips, Empty, PageHeader, PlusButton, StatusBadge } from '../components/ui'

const FILTERS = ['tutti', 'posseduti', 'in arrivo', 'archivio'] as const
type Filter = (typeof FILTERS)[number]

export default function CollectionPage() {
  const { data } = useStore()
  const { start, job } = useCatalogJob()
  const [filter, setFilter] = useState<Filter>('tutti')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [choosing, setChoosing] = useState<Perfume | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const imp = useImportFile(setMsg)

  const all = data.perfumes.filter(isReal)
  const toFix = all.filter((p) => catalogState(p) !== 'ok')
  const neverSearched = toFix.filter((p) => !p.match)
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
      const notes = [...p.notes.top, ...p.notes.heart, ...p.notes.base]
      return [p.brand, p.name, ...notes, ...notes.map(noteIt), ...(p.catalog?.profile.accords.map((a) => accordIt(a.name)) ?? [])].some((x) => x.toLowerCase().includes(s))
    })
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))
  const owned = all.filter((p) => p.status === 'posseduto').length

  return (
    <div className="rise">
      {imp.input}
      <PageHeader eyebrow={all.length ? `${owned} posseduti · ${all.length} in totale` : 'La tua collezione'} title="Collezione" action={<PlusButton label="Aggiungi" onClick={() => setAdding(true)} />} />

      {msg && (
        <button className="card mb-4 w-full p-4 text-left text-[15px] text-gold-soft" onClick={() => setMsg(null)}>
          {msg}
        </button>
      )}

      <JobCard />

      {!job.running && toFix.length > 0 && (
        <div className="card mb-5 p-5">
          <p className="text-[18px] font-semibold">
            {toFix.length === 1 ? '1 profumo da sistemare' : `${toFix.length} profumi da sistemare`}
          </p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">Senza scheda del catalogo mancano note, accordi e durata, e i consigli sono meno precisi.</p>
          <div className="mt-3 divide-y divide-line">
            {toFix.slice(0, 6).map((p) => {
              const st = catalogState(p)
              return (
                <button key={p.id} onClick={() => setChoosing(p)} className="flex w-full items-center gap-3 py-3 text-left">
                  <Bottle perfume={p} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold">{p.name}</p>
                    <p className="text-[14px] text-muted">{st === 'scegli' ? 'Più versioni: scegli la tua' : st === 'errore' ? 'Errore nella ricerca' : p.match ? 'Non trovato: cercalo a mano' : 'Non ancora cercato'}</p>
                  </div>
                  <span className="text-[15px] font-semibold text-gold">{st === 'scegli' ? 'Scegli' : 'Cerca'}</span>
                </button>
              )
            })}
          </div>
          {neverSearched.length > 0 && (
            <Button className="mt-3 w-full" onClick={() => start(neverSearched.map((p) => p.id))}>
              Cerca {neverSearched.length === 1 ? '1 profumo' : `${neverSearched.length} profumi`} nel catalogo
            </Button>
          )}
        </div>
      )}

      {all.length === 0 ? (
        <Empty
          icon="🧴"
          title="La collezione è vuota"
          text="Importa il file con i tuoi profumi oppure aggiungili uno alla volta cercandoli nel catalogo."
          action={
            <div className="flex flex-col gap-3">
              <Button onClick={imp.open}>Importa file</Button>
              <Button variant="secondary" onClick={() => setAdding(true)}>
                Cerca nel catalogo
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <input className="field mb-3" placeholder="Cerca per nome, brand o nota" value={q} onChange={(e) => setQ(e.target.value)} />
          <Chips options={FILTERS} value={filter} onChange={setFilter} />
          {list.length === 0 ? (
            <div className="mt-4">
              <Empty title="Nessun risultato" text="Prova un altro filtro o una ricerca diversa." />
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3">
              {list.map((p) => (
                <PerfumeCard key={p.id} p={p} />
              ))}
            </div>
          )}
        </>
      )}

      <AddSheet
        open={adding}
        onClose={() => setAdding(false)}
        onImport={() => {
          setAdding(false)
          imp.open()
        }}
      />
      {choosing && <ChooseSheet perfume={choosing} onClose={() => setChoosing(null)} />}
    </div>
  )
}

function PerfumeCard({ p }: { p: Perfume }) {
  const top = p.catalog?.profile.accords.slice(0, 2).map((a) => accordIt(a.name).toLowerCase())
  return (
    <Link to={`/profumo/${p.id}`} className="card flex flex-col p-2.5 pb-4 transition-transform active:scale-[0.98]">
      <div className="relative aspect-square">
        <Bottle perfume={p} radius={18} />
        <div className="absolute left-2 top-2 flex gap-1.5">
          <StatusBadge perfume={p} />
        </div>
        {p.rating != null && (
          <span className="liquid-glass absolute right-2 top-2 grid h-9 min-w-9 place-items-center rounded-full px-2 text-[16px] font-bold">{p.rating}</span>
        )}
      </div>
      <div className="px-1.5">
        <p className="mt-3 truncate text-[14px] text-muted">{p.brand}</p>
        <p className="line-clamp-2 min-h-[2.5em] text-[17px] font-semibold leading-snug">{p.name}</p>
        <p className="mt-1.5 truncate text-[14px] text-muted">{top?.length ? top.join(' · ') : catalogState(p) === 'ok' ? '' : 'Da collegare al catalogo'}</p>
      </div>
    </Link>
  )
}
