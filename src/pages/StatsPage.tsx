import { useRef, useState } from 'react'
import type { Accent } from '../domain/types'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { byFamily, bySeason, collectionValue, isOwned, mostUsed, neglected, usageByPerfume } from '../domain/stats'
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
  const usage = usageByPerfume(data.perfumes, data.logs, todayISO())
  const top = mostUsed(usage)
  const forgotten = neglected(usage).slice(0, 5)
  const withCost = usage.filter((u) => u.costPerWear != null && u.perfume.status !== 'in_arrivo').sort((a, b) => a.costPerWear! - b.costPerWear!)
  const seasons = bySeason(data.perfumes)
  const families = byFamily(data.perfumes)
  const owned = data.perfumes.filter(isOwned).length
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function doExport() {
    const blob = new Blob([exportJSON(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `martucc-scent-backup-${todayISO()}.json`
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
      <PageHeader eyebrow="La tua collezione in numeri" title="Statistiche" />

      <div className="grid grid-cols-3 gap-3">
        <Kpi value={String(owned)} label="Posseduti" />
        <Kpi value={String(data.logs.length)} label="Utilizzi" />
        <Kpi value={euro(collectionValue(data.perfumes))} label="Valore" />
      </div>

      <SectionTitle>Più usati</SectionTitle>
      {top.length === 0 ? (
        <Empty title="Nessun dato" text="Registra qualche utilizzo nel diario." />
      ) : (
        <Card className="space-y-4">
          {top.map((u) => (
            <Link key={u.perfume.id} to={`/profumo/${u.perfume.id}`} className="block">
              <div className="mb-1.5 flex justify-between text-[15px]">
                <span className="truncate font-medium">{u.perfume.name}</span>
                <span className="text-muted tabular-nums">{u.wears}×</span>
              </div>
              <Bar value={u.wears} max={top[0].wears} />
            </Link>
          ))}
        </Card>
      )}

      <SectionTitle>Trascurati</SectionTitle>
      {forgotten.length === 0 ? (
        <Empty title="Rotazione perfetta" text="Nessun profumo fermo da più di 14 giorni." />
      ) : (
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
          {forgotten.map((u) => (
            <Link key={u.perfume.id} to={`/profumo/${u.perfume.id}`} className="card w-36 shrink-0 p-4">
              <Bottle perfume={u.perfume} size={36} />
              <p className="mt-3 line-clamp-2 text-[16px] font-semibold leading-snug">{u.perfume.name}</p>
              <p className="mt-1 text-[14px] text-warn">{u.daysSinceLast == null ? 'Mai usato' : `${u.daysSinceLast} giorni fa`}</p>
            </Link>
          ))}
        </div>
      )}

      <SectionTitle>Costo per utilizzo</SectionTitle>
      {withCost.length === 0 ? (
        <Empty title="Mancano i prezzi" text="Inserisci il prezzo pagato nei profumi per vedere quanto ti costa ogni uso." />
      ) : (
        <Card className="divide-y divide-line py-1">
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

      <SectionTitle>Stagioni</SectionTitle>
      <Distribution items={seasons} />

      <SectionTitle>Famiglie</SectionTitle>
      <Distribution items={families} />

      <SectionTitle>Aspetto</SectionTitle>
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

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <Card className="p-4">
      <p className="truncate text-[24px] font-bold tabular-nums">{value}</p>
      <p className="text-[14px] text-muted">{label}</p>
    </Card>
  )
}

function Distribution({ items }: { items: { key: string; count: number }[] }) {
  if (items.length === 0) return <Empty title="Nessun dato" text="Compila stagioni e famiglie dei tuoi profumi." />
  const max = Math.max(...items.map((i) => i.count))
  return (
    <Card className="space-y-3">
      {items.map((i) => (
        <div key={i.key} className="flex items-center gap-3 text-[15px]">
          <span className="w-24 shrink-0 cap-first">{i.key}</span>
          <Bar value={i.count} max={max} />
          <span className="w-6 text-right text-muted tabular-nums">{i.count}</span>
        </div>
      ))}
    </Card>
  )
}
