import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { isReal } from '../domain/stats'
import { Bottle, Chips, Empty, Button, PageHeader, StatusBadge, cx } from '../components/ui'

const FILTERS = ['tutti', 'posseduti', 'in arrivo', 'archivio'] as const
type Filter = (typeof FILTERS)[number]

export default function CollectionPage() {
  const { data } = useStore()
  const [filter, setFilter] = useState<Filter>('tutti')
  const [q, setQ] = useState('')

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
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))

  const owned = all.filter((p) => p.status === 'posseduto').length

  return (
    <div className="rise">
      <PageHeader
        eyebrow={`${owned} posseduti · ${all.length} totali`}
        title="Collezione"
        action={
          <Link to="/profumo/nuovo" aria-label="Aggiungi profumo" className="grid h-11 w-11 place-items-center rounded-full bg-text text-2xl font-light text-ink active:scale-95">
            +
          </Link>
        }
      />
      <input className="field mb-3" placeholder="Cerca per nome, brand, nota…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips options={FILTERS} value={filter} onChange={setFilter} />

      {list.length === 0 ? (
        <div className="mt-4">
          <Empty
            title={all.length === 0 ? 'La collezione è vuota' : 'Nessun risultato'}
            text={all.length === 0 ? 'Aggiungi il primo profumo con il pulsante +.' : 'Prova un altro filtro o una ricerca diversa.'}
            action={
              all.length === 0 && (
                <Link to="/profumo/nuovo">
                  <Button>Aggiungi profumo</Button>
                </Link>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {list.map((p) => {
            const pct = p.bottleMl > 0 ? Math.min(100, (p.mlEstimated / p.bottleMl) * 100) : 0
            return (
              <Link key={p.id} to={`/profumo/${p.id}`} className="glass flex flex-col rounded-[var(--radius-card)] p-4 transition-transform active:scale-[0.97]">
                <div className="flex items-start justify-between">
                  <Bottle perfume={p} size={46} />
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-[13px] font-semibold text-gold">★ {p.rating}</span>
                    <StatusBadge perfume={p} />
                  </div>
                </div>
                <p className="mt-4 truncate text-[12px] text-muted">{p.brand}</p>
                <p className="line-clamp-2 min-h-[2.5em] text-[16px] font-semibold leading-tight tracking-tight">{p.name}</p>
                <p className="mt-1 text-[12px] cap-first text-muted">
                  {p.concentration} · {p.families[0]}
                </p>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-faint/40">
                  <div className={cx('h-full rounded-full', pct < 15 ? 'bg-warn' : 'bg-text/70')} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-muted tabular-nums">
                  {Math.round(p.mlEstimated)} / {p.bottleMl} ml
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
