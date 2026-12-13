import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../state/store'
import { usageByPerfume } from '../domain/stats'
import { offerLinks } from '../domain/insights'
import { STATUS_LABEL } from '../domain/labels'
import { formatDay, todayISO } from '../lib/dates'
import { Bar, Bottle, Button, Card, Meter, SectionTitle, StatusBadge, euro } from '../components/ui'

export function BackButton({ to }: { to?: string }) {
  const nav = useNavigate()
  return (
    <button onClick={() => (to ? nav(to) : nav(-1))} className="flex items-center gap-1 py-2 text-[17px] text-gold">
      <span className="text-[22px] leading-none">‹</span> Indietro
    </button>
  )
}

export default function PerfumeDetailPage() {
  const { id } = useParams()
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const p = data.perfumes.find((x) => x.id === id)

  if (!p) {
    return (
      <div>
        <BackButton to="/collezione" />
        <p className="mt-10 text-center text-muted">Profumo non trovato.</p>
      </div>
    )
  }

  const usage = usageByPerfume([p], data.logs, todayISO())[0]
  const pct = p.bottleMl > 0 ? (p.mlEstimated / p.bottleMl) * 100 : 0

  return (
    <div className="rise">
      <div className="flex items-center justify-between">
        <BackButton />
        <Link to={`/profumo/${p.id}/modifica`} className="py-2 text-[17px] font-semibold text-gold">
          Modifica
        </Link>
      </div>

      <div className="flex flex-col items-center pb-6 pt-4 text-center">
        <Bottle perfume={p} size={96} />
        <p className="mt-6 text-[15px] text-muted">{p.brand}</p>
        <h1 className="text-[30px] font-bold leading-tight tracking-tight">{p.name}</h1>
        <div className="mt-2 flex items-center gap-2 text-[14px] text-muted">
          <span>{p.concentration}</span>·<span>{p.bottleMl} ml</span>
          <StatusBadge perfume={p} />
        </div>
        {p.character && <p className="mt-3 text-[16px] italic text-text/80">“{p.character}”</p>}
        {p.status === 'in_arrivo' && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {p.statusNote && <p className="text-[14px] text-sky">{p.statusNote}</p>}
            <Button onClick={() => dispatch({ type: 'upsertPerfume', perfume: { ...p, status: 'posseduto' } })}>È arrivato</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Voto" value={`${p.rating}/10`} />
        <Stat label="Utilizzi" value={String(usage.wears)} />
        <Stat label="€ / uso" value={usage.costPerWear != null ? euro(usage.costPerWear, usage.costPerWear < 10 ? 2 : 0) : '—'} />
      </div>

      <SectionTitle>Piramide olfattiva</SectionTitle>
      <Card className="space-y-4">
        <NoteRow label="Testa" notes={p.notes.top} />
        <NoteRow label="Cuore" notes={p.notes.heart} />
        <NoteRow label="Fondo" notes={p.notes.base} />
      </Card>

      <SectionTitle>Profilo</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <Row label="Famiglia" value={p.families.join(', ') || '—'} />
        <Row label="Stagioni" value={p.seasons.join(', ') || '—'} />
        <Row label="Occasioni" value={p.occasions.join(', ') || '—'} />
        <Row label="Longevità" value={<Meter value={p.longevity} />} />
        <Row label="Proiezione" value={<Meter value={p.projection} />} />
      </Card>

      <SectionTitle>Flacone</SectionTitle>
      <Card>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-[15px] text-muted">ml residui stimati</span>
          <span className="text-[22px] font-semibold tabular-nums">
            {Math.round(p.mlEstimated * 10) / 10}
            <span className="text-[14px] text-muted"> / {p.bottleMl} ml</span>
          </span>
        </div>
        <Bar value={p.mlEstimated} max={p.bottleMl} color={pct < 15 ? 'bg-warn' : 'bg-gold'} />
        <p className="mt-2 text-[12px] text-muted">Scalati 0,1 ml per ogni spruzzo registrato nel diario.</p>
      </Card>

      <SectionTitle>Acquisto</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <Row label="Prezzo pagato" value={euro(p.pricePaid, 2)} />
        <Row label="Negozio" value={p.shop || '—'} />
        <Row label="Data" value={p.purchaseDate ? formatDay(p.purchaseDate) : '—'} />
        <Row label="Stato" value={STATUS_LABEL[p.status]} />
      </Card>

      <SectionTitle>Storico</SectionTitle>
      <Card className="divide-y divide-line py-1">
        <Row label="Ultimo utilizzo" value={usage.lastUsed ? formatDay(usage.lastUsed) : 'Mai'} />
        <Row label="Spruzzi totali" value={String(usage.sprays)} />
        <Row label="Complimenti" value={String(usage.compliments)} />
      </Card>

      <SectionTitle>Miglior prezzo</SectionTitle>
      <div className="flex flex-wrap gap-2">
        {offerLinks(`${p.brand} ${p.name} ${p.concentration}`).map((l) => (
          <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="glass rounded-full px-4 py-2 text-[14px] font-medium text-gold">
            {l.label} ↗
          </a>
        ))}
      </div>

      <div className="mt-10">
        {confirmDelete ? (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(false)}>
              Annulla
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => {
                dispatch({ type: 'deletePerfume', id: p.id })
                nav('/collezione', { replace: true })
              }}
            >
              Elimina davvero
            </Button>
          </div>
        ) : (
          <Button variant="danger" className="w-full" onClick={() => setConfirmDelete(true)}>
            Elimina dalla collezione
          </Button>
        )}
        {confirmDelete && <p className="mt-2 text-center text-[12px] text-muted">Verranno eliminate anche le voci del diario di questo profumo.</p>}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4 text-center">
      <p className="text-[20px] font-semibold tabular-nums">{value}</p>
      <p className="text-[12px] text-muted">{label}</p>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span className="text-[15px] text-muted">{label}</span>
      <span className="text-right text-[15px] cap-first">{value}</span>
    </div>
  )
}

function NoteRow({ label, notes }: { label: string; notes: string[] }) {
  return (
    <div>
      <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      {notes.length ? (
        <div className="flex flex-wrap gap-2">
          {notes.map((n) => (
            <span key={n} className="rounded-full bg-surface-2 px-3 py-1.5 text-[14px] cap-first">
              {n}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[14px] text-faint">—</p>
      )}
    </div>
  )
}
