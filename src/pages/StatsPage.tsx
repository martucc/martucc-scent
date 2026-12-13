import { useRef, useState } from 'react'
import type { Accent } from '../domain/types'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { mostUsed, neglected, usageByPerfume } from '../domain/stats'
import { analysed, brandShare, performanceGrid, profileRadar, seasonCoverage, signature, soulShare, spending, topNotes, usageCalendar } from '../domain/analysis'
import { BigStat, Donut, PerformanceMap, Radar, RankBars, SeasonRings, UsageHeatmap } from '../components/charts'
import { exportJSON, importJSON } from '../services/storage'
import { todayISO } from '../lib/dates'
import { Bar, Bottle, Button, Card, Empty, PageHeader, SectionTitle, euro } from '../components/ui'

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'ghiaccio', label: 'Ghiaccio', color: '#8ec5ff' },
  { id: 'lavanda', label: 'Lavanda', color: '#b8a4ff' },
  { id: 'menta', label: 'Menta', color: '#74e0b5' },
  { id: 'argento', label: 'Argento', color: '#e5e7ec' },
]

export default function StatsPage() {
  const { data, dispatch } = useStore()
  const today = todayISO()
  const ps = analysed(data.perfumes)
  const usage = usageByPerfume(data.perfumes, data.logs, today)
  const top = mostUsed(usage)
  const forgotten = neglected(usage).slice(0, 6)
  const withCost = usage.filter((u) => u.costPerWear != null && u.wears > 0).sort((a, b) => a.costPerWear! - b.costPerWear!).slice(0, 6)
  const sig = signature(ps)
  const souls = soulShare(ps)
  const radar = profileRadar(ps)
  const notes = topNotes(ps, 10)
  const money = spending(ps)
  const brands = brandShare(ps).slice(0, 6)
  const hasFamilies = souls.some((s) => s.count > 0)
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function doExport() {
    const blob = new Blob([exportJSON(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `martucc-scent-backup-${today}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function doImport(f: File) {
    try {
      dispatch({ type: 'load', data: { ...importJSON(await f.text()), settings: data.settings } })
      setMsg('Backup ripristinato.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <div className="rise">
      <PageHeader eyebrow="La tua collezione" title="Analisi" />

      {ps.length === 0 ? (
        <Empty title="Ancora niente da analizzare" text="Aggiungi o importa i tuoi profumi dalla Collezione." />
      ) : (
        <>
          <div className="card relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-gold/25 blur-3xl" />
            <div className="relative flex -space-x-3">
              {ps.slice(0, 6).map((p) => (
                <div key={p.id} className="rounded-[16px] ring-[3px] ring-surface">
                  <Bottle perfume={p} size={52} round={16} />
                </div>
              ))}
            </div>
            <p className="relative mt-5 text-[14px] font-semibold uppercase tracking-wider text-gold">La tua firma</p>
            <p className="relative mt-1 text-[28px] font-bold leading-tight tracking-tight">{sig?.title}</p>
            <p className="relative mt-2 text-[16px] leading-relaxed text-text/85">{sig?.text}</p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <BigStat value={ps.length} label="Profumi" hint={`${brandShare(ps).length} brand`} />
            <BigStat value={money.priced ? euro(money.total) : '—'} label="Valore" hint={money.priced < ps.length ? `${money.priced} su ${ps.length} con prezzo` : undefined} />
            <BigStat value={data.logs.length} label="Utilizzi" hint={top[0] ? `Re: ${top[0].perfume.name}` : undefined} />
            <BigStat value={money.mlLeft ? `${Math.round(money.mlLeft)} ml` : '—'} label="Profumo in casa" hint={money.mlLeft ? `≈ ${Math.round(money.mlLeft / 0.1 / 4).toLocaleString('it-IT')} giornate` : undefined} />
          </div>

          <SectionTitle>Anima olfattiva</SectionTitle>
          <Card>
            {hasFamilies ? (
              <Donut slices={souls.map((s) => ({ id: s.id, label: s.label, color: s.color, count: s.count }))} />
            ) : (
              <p className="text-[15px] text-muted">Completa le famiglie dei profumi (anche dal catalogo) per vedere la tua anima olfattiva.</p>
            )}
          </Card>

          {hasFamilies && (
            <>
              <SectionTitle>Profilo</SectionTitle>
              <Card>
                <Radar axes={radar} />
                <p className="mt-2 text-center text-[14px] text-muted">Conta tutte le famiglie di ogni profumo, non solo la principale.</p>
              </Card>
            </>
          )}

          <SectionTitle>Stagioni</SectionTitle>
          <Card>
            <SeasonRings items={seasonCoverage(ps)} total={ps.length} />
          </Card>

          <SectionTitle>Note ricorrenti</SectionTitle>
          <Card>
            {notes.length ? (
              <RankBars detail="In:" items={notes.map((n) => ({ label: n.label, value: n.count, display: n.count === 1 ? '1 profumo' : `${n.count} profumi`, sub: n.perfumes }))} />
            ) : (
              <p className="text-[15px] text-muted">Le note arrivano dal catalogo: usa “Completa dal catalogo” in Collezione.</p>
            )}
          </Card>

          <SectionTitle>Durata e scia</SectionTitle>
          <Card>
            <PerformanceMap cells={performanceGrid(ps)} />
          </Card>

          <SectionTitle>Come li usi</SectionTitle>
          <Card>
            <UsageHeatmap cols={usageCalendar(data.logs, today)} />
          </Card>
          {top.length > 0 && (
            <Card className="mt-3 space-y-4">
              {top.map((u) => (
                <Link key={u.perfume.id} to={`/profumo/${u.perfume.id}`} className="flex items-center gap-3">
                  <Bottle perfume={u.perfume} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex justify-between text-[15px]">
                      <span className="truncate font-medium">{u.perfume.name}</span>
                      <span className="text-muted tabular-nums">{u.wears}×</span>
                    </div>
                    <Bar value={u.wears} max={top[0].wears} />
                  </div>
                </Link>
              ))}
            </Card>
          )}

          <SectionTitle>Da rimettere in giro</SectionTitle>
          {forgotten.length === 0 ? (
            <Empty title="Rotazione perfetta" text="Nessun profumo fermo da più di 14 giorni." />
          ) : (
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
              {forgotten.map((u) => (
                <Link key={u.perfume.id} to={`/profumo/${u.perfume.id}`} className="card w-36 shrink-0 p-2.5 pb-4">
                  <div className="aspect-square">
                    <Bottle perfume={u.perfume} fill round={16} />
                  </div>
                  <p className="mt-3 line-clamp-2 px-1 text-[15px] font-semibold leading-snug">{u.perfume.name}</p>
                  <p className="mt-1 px-1 text-[13px] text-warn">{u.daysSinceLast == null ? 'Mai usato' : `${u.daysSinceLast} giorni fa`}</p>
                </Link>
              ))}
            </div>
          )}

          <SectionTitle>Spesa</SectionTitle>
          {money.priced === 0 ? (
            <Empty title="Mancano i prezzi" text="Inserisci il prezzo pagato per vedere spesa, € al ml e costo per utilizzo." />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <BigStat value={money.average != null ? euro(money.average) : '—'} label="Prezzo medio" />
                <BigStat value={money.avgPerMl != null ? euro(money.avgPerMl, 2) : '—'} label="Media al ml" />
              </div>
              <Card className="mt-3">
                <p className="mb-4 text-[15px] text-muted">Per brand</p>
                <RankBars
                  items={brands.map((b) => ({ label: b.brand, value: b.spent || b.count, display: b.spent ? `${euro(b.spent)} · ${b.count}` : `${b.count}` }))}
                />
              </Card>
              {withCost.length > 0 && (
                <Card className="mt-3 divide-y divide-line py-1">
                  <p className="pb-2 pt-3 text-[15px] text-muted">Costo per utilizzo</p>
                  {withCost.map((u) => (
                    <div key={u.perfume.id} className="flex items-center justify-between py-3 text-[15px]">
                      <span className="truncate pr-3">{u.perfume.name}</span>
                      <span className="shrink-0 tabular-nums">
                        <span className="text-[17px] font-semibold">{euro(u.costPerWear, 2)}</span>
                        <span className="text-[14px] text-muted"> · {u.wears} usi</span>
                      </span>
                    </div>
                  ))}
                </Card>
              )}
            </>
          )}
        </>
      )}

      <SectionTitle>Impostazioni · Aspetto</SectionTitle>
      <Card>
        <p className="mb-4 text-[15px] text-muted">Colore d'accento</p>
        <div className="flex justify-between">
          {ACCENTS.map((a) => {
            const on = (data.settings?.accent ?? 'ghiaccio') === a.id
            return (
              <button key={a.id} onClick={() => dispatch({ type: 'setSettings', settings: { accent: a.id } })} className="flex flex-col items-center gap-2">
                <span
                  className="grid h-12 w-12 place-items-center rounded-full transition-transform active:scale-95"
                  style={{ background: a.color, boxShadow: on ? `0 0 0 3px #000, 0 0 0 5px ${a.color}` : 'none' }}
                >
                  {on && <span className="text-[18px] font-bold text-black">✓</span>}
                </span>
                <span className={on ? 'text-[14px] font-semibold' : 'text-[14px] text-muted'}>{a.label}</span>
              </button>
            )
          })}
        </div>
      </Card>

      <SectionTitle>Backup</SectionTitle>
      <Card>
        <p className="text-[15px] text-muted">I dati restano solo sul telefono. Esporta un file per non perderli se cambi dispositivo.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={doExport}>
            Esporta
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => fileRef.current?.click()}>
            Importa
          </Button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        </div>
        {msg && <p className="mt-3 text-[15px] text-gold">{msg}</p>}
      </Card>
    </div>
  )
}

