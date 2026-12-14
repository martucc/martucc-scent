import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Accent } from '../domain/types'
import { useStore } from '../state/store'
import { mostUsed, neglected, usageByPerfume } from '../domain/stats'
import { analysed, brandShare, performanceGrid, profileRadar, seasonCoverage, signature, soulShare, spending, topNotes, usageCalendar } from '../domain/analysis'
import { BigStat, Donut, PerformanceMap, Radar, RankBars, SeasonRings, UsageHeatmap } from '../components/charts'
import { exportJSON, importJSON } from '../services/storage'
import { catalogLog, testKey } from '../services/scentrev'
import { todayISO } from '../lib/dates'
import { noteIt } from '../domain/italian'
import { useImportFile } from '../components/collection'
import { reviewCollection } from '../domain/review'
import { missingAccords } from '../services/discover'
import { ReviewAdvice, ReviewCard, ReviewComment } from '../components/ReviewCard'
import { Bar, Bottle, Button, Card, Empty, Label, PageHeader, Row, SectionTitle, Segmented, Sheet, euro } from '../components/ui'

const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'ghiaccio', label: 'Ghiaccio', color: '#8ec5ff' },
  { id: 'lavanda', label: 'Lavanda', color: '#b8a4ff' },
  { id: 'menta', label: 'Menta', color: '#74e0b5' },
  { id: 'argento', label: 'Argento', color: '#e5e7ec' },
]

const VERSION = '1.0.0'

export default function ProfilePage() {
  const { data, dispatch } = useStore()
  const today = todayISO()
  const ps = analysed(data.perfumes)
  const usage = usageByPerfume(data.perfumes, data.logs, today)
  const top = mostUsed(usage)
  const forgotten = neglected(usage).slice(0, 6)
  const withCost = usage.filter((u) => u.costPerWear != null && u.wears > 0).sort((a, b) => a.costPerWear! - b.costPerWear!).slice(0, 6)
  const sig = signature(ps)
  const review = reviewCollection(data.perfumes, data.logs, today, missingAccords(data.perfumes, 2))
  const souls = soulShare(ps)
  const radar = profileRadar(ps)
  const notes = topNotes(ps, 10)
  const money = spending(ps)
  const brands = brandShare(ps).slice(0, 6)
  const hasFamilies = souls.some((s) => s.count > 0)
  const [sheet, setSheet] = useState<null | 'key' | 'diag'>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const imp = useImportFile(setMsg)

  function doExport() {
    const blob = new Blob([exportJSON(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `martucc-scent-backup-${today}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function doRestore(f: File) {
    try {
      dispatch({ type: 'load', data: { ...importJSON(await f.text()), settings: data.settings, onboarded: true } })
      setMsg('Backup ripristinato.')
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  const key = data.settings?.scentrevKey ?? ''

  return (
    <div className="rise">
      {imp.input}
      <PageHeader eyebrow="Martucc" title="Profilo" />

      {ps.length === 0 ? (
        <Empty icon="📊" title="Ancora niente da analizzare" text="Importa o aggiungi i tuoi profumi: qui vedrai la tua firma olfattiva con i grafici." />
      ) : (
        <>
      {review && (
        <>
          <ReviewCard review={review} />
          <SectionTitle>Il commento</SectionTitle>
          <ReviewComment review={review} />
          <SectionTitle>Come migliorarla</SectionTitle>
          <ReviewAdvice review={review} />
          <SectionTitle>La tua firma</SectionTitle>
        </>
      )}
      <div className="card relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-gold/25 blur-3xl" />
        <div className="relative flex -space-x-3">
          {ps.slice(0, 6).map((p) => (
            <div key={p.id} className="rounded-[16px] ring-[3px] ring-surface">
              <Bottle perfume={p} size={52} radius={16} />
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
          <RankBars detail="In:" items={notes.map((n) => ({ label: noteIt(n.label), value: n.count, display: n.count === 1 ? '1 profumo' : `${n.count} profumi`, sub: n.perfumes }))} />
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
                <Bottle perfume={u.perfume} radius={16} />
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

      <SectionTitle>Impostazioni</SectionTitle>
      {msg && (
        <button className="card mb-3 w-full p-4 text-left text-[15px] text-gold-soft" onClick={() => setMsg(null)}>
          {msg}
        </button>
      )}
      <div className="card divide-y divide-line px-4 py-1">
        <Row icon="🔑" label="Catalogo ScentRev" value={key ? 'Collegato' : 'Da collegare'} onClick={() => setSheet('key')} />
        <div className="py-3">
          <p className="mb-2.5 text-[15px] text-muted">Consigli d'acquisto per</p>
          <Segmented options={['uomo', 'tutti', 'donna'] as const} value={data.settings?.audience ?? 'uomo'} onChange={(v) => dispatch({ type: 'setSettings', settings: { audience: v } })} render={(v) => (v === 'tutti' ? 'Tutti' : v === 'uomo' ? 'Uomo' : 'Donna')} />
        </div>
        <div className="py-4">
          <p className="mb-3 text-[15px] text-muted">Colore</p>
          <div className="flex justify-between px-1">
            {ACCENTS.map((a) => {
              const on = (data.settings?.accent ?? 'ghiaccio') === a.id
              return (
                <button key={a.id} onClick={() => dispatch({ type: 'setSettings', settings: { accent: a.id } })} className="flex flex-col items-center gap-2">
                  <span className="grid h-11 w-11 place-items-center rounded-full transition-transform active:scale-95" style={{ background: a.color, boxShadow: on ? `0 0 0 3px #1c1c1e, 0 0 0 5px ${a.color}` : 'none' }}>
                    {on && <span className="text-[17px] font-bold text-black">✓</span>}
                  </span>
                  <span className={on ? 'text-[13px] font-semibold' : 'text-[13px] text-muted'}>{a.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="card mt-3 divide-y divide-line px-4 py-1">
        <Row icon="📥" label="Importa collezione da file" onClick={imp.open} />
        <Row icon="💾" label="Esporta backup" onClick={doExport} />
        <Row icon="♻️" label="Ripristina backup" onClick={() => backupRef.current?.click()} />
        <Row icon="🩺" label="Diagnostica catalogo" value={catalogLog.length ? `${catalogLog.length}` : undefined} onClick={() => setSheet('diag')} />
      </div>
      <input ref={backupRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && doRestore(e.target.files[0])} />
      <p className="mt-4 text-center text-[13px] text-faint">Martucc Scent {VERSION} · dati salvati solo su questo telefono</p>

      <KeySheet open={sheet === 'key'} onClose={() => setSheet(null)} current={key} onSave={(k) => dispatch({ type: 'setSettings', settings: { scentrevKey: k } })} />
      <Sheet open={sheet === 'diag'} onClose={() => setSheet(null)} title="Diagnostica catalogo">
        <p className="mb-4 text-[15px] leading-relaxed text-muted">Le ultime chiamate al catalogo, con l'esito. Se qualcosa non va, fai uno screenshot di questa schermata.</p>
        {catalogLog.length === 0 ? (
          <p className="text-[16px] text-muted">Nessuna chiamata da quando hai aperto l'app.</p>
        ) : (
          <div className="space-y-2">
            {catalogLog.map((l, i) => (
              <div key={i} className="rounded-2xl bg-surface p-3">
                <p className="text-[14px] font-semibold">
                  <span className={l.ok ? 'text-good' : 'text-bad'}>{l.ok ? '✓' : '✕'}</span> {l.what} · {new Date(l.at).toLocaleTimeString('it-IT')}
                </p>
                <p className="mt-1 break-all font-mono text-[12px] text-muted">{l.detail}</p>
              </div>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  )
}

function KeySheet({ open, onClose, current, onSave }: { open: boolean; onClose: () => void; current: string; onSave: (k: string) => void }) {
  const [k, setK] = useState(current)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="Catalogo ScentRev">
      <p className="text-[16px] leading-relaxed text-text/85">
        Il catalogo (126.000 profumi) serve per note, accordi, durata e consigli. La chiave gratuita si crea su <span className="text-gold">mcp.scentrev.com</span>: incollala qui. Resta solo su questo telefono e non entra nei backup.
      </p>
      <div className="mt-5">
        <Label>Chiave (inizia con frag_live_)</Label>
        <input className="field font-mono text-[15px]" value={k} onChange={(e) => setK(e.target.value.trim())} placeholder="frag_live_…" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          disabled={!k || busy}
          onClick={async () => {
            setBusy(true)
            setStatus(null)
            try {
              const hits = await testKey(k)
              setStatus({ ok: true, text: hits.length ? `Funziona. Esempio: ${hits[0].name}.` : 'Collegato, ma la ricerca di prova è vuota.' })
            } catch (e) {
              setStatus({ ok: false, text: (e as Error).message })
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Provo…' : 'Prova'}
        </Button>
        <Button
          className="flex-1"
          disabled={!k}
          onClick={() => {
            onSave(k)
            onClose()
          }}
        >
          Salva
        </Button>
      </div>
      {status && <p className={status.ok ? 'mt-4 text-[15px] text-good' : 'mt-4 text-[15px] text-bad'}>{status.text}</p>}
    </Sheet>
  )
}
