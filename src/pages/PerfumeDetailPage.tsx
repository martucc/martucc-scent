import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../state/store'
import { usageByPerfume } from '../domain/stats'
import { offerLinks } from '../domain/insights'
import { STATUS_LABEL } from '../domain/labels'
import { formatDay, todayISO } from '../lib/dates'
import { Bar, Bottle, Button, Card, Meter, SectionTitle, StatusBadge, euro } from '../components/ui'
import { CatalogMatchSheet } from '../components/CatalogMatchSheet'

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
  const [matching, setMatching] = useState(false)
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
  const pct = p.bottleMl && p.mlEstimated != null ? (p.mlEstimated / p.bottleMl) * 100 : null

  return (
    <div className="rise">
      <div className="flex items-center justify-between">
        <BackButton />
        <Link to={`/profumo/${p.id}/modifica`} className="py-2 text-[16px] tracking-wide text-gold">
          Modifica
        </Link>
      </div>

      <div className="flex flex-col items-center pb-6 pt-4 text-center">
        <Bottle perfume={p} size={96} />
        <p className="eyebrow mt-8">{p.brand}</p>
        <h1 className="display mt-1 text-[42px]">{p.name}</h1>
        <div className="mt-2 flex items-center gap-2 text-[14px] text-muted">
          {[p.concentration, p.bottleMl ? `${p.bottleMl} ml` : null].filter(Boolean).join(' · ')}
          <StatusBadge perfume={p} />
        </div>
        {p.character && <p className="display mt-4 text-[21px] italic text-gold-soft">“{p.character}”</p>}
        {p.status === 'in_arrivo' && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {p.statusNote && <p className="text-[14px] text-sky">{p.statusNote}</p>}
            <Button onClick={() => dispatch({ type: 'upsertPerfume', perfume: { ...p, status: 'posseduto' } })}>È arrivato</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Voto" value={p.rating != null ? `${p.rating}/10` : '—'} />
        <Stat label="Utilizzi" value={String(usage.wears)} />
        <Stat label="€ / uso" value={usage.costPerWear != null ? euro(usage.costPerWear, usage.costPerWear < 10 ? 2 : 0) : '—'} />
      </div>

      {(p.profileEstimated || (!p.notes.top.length && !p.notes.heart.length && !p.notes.base.length)) && (
        <Card className="mt-3 border-gold/30">
          <p className="display text-[22px]">Profilo da confermare</p>
          <p className="mt-1 text-[14px] text-muted">
            {p.profileEstimated ? 'Famiglie, stagioni, longevità e proiezione sono stime iniziali. ' : ''}
            Importa note e famiglie esatte dal catalogo.
          </p>
          <Button className="mt-3 w-full py-2.5 text-[15px]" onClick={() => setMatching(true)}>
            Completa dal catalogo
          </Button>
        </Card>
      )}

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
        {pct != null ? (
          <>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[15px] text-muted">ml residui stimati</span>
              <span className="display text-[30px] tabular-nums">
                {Math.round((p.mlEstimated ?? 0) * 10) / 10}
                <span className="text-[14px] text-muted"> / {p.bottleMl} ml</span>
              </span>
            </div>
            <Bar value={p.mlEstimated ?? 0} max={p.bottleMl ?? 0} color={pct < 15 ? 'bg-warn' : 'bg-gold'} />
            <p className="mt-2 text-[12px] text-muted">Scalati 0,1 ml per ogni spruzzo registrato nel diario.</p>
          </>
        ) : (
          <p className="text-[14px] text-muted">Formato e ml residui non ancora inseriti. Tocca Modifica per aggiungerli.</p>
        )}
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
        {offerLinks(`${p.brand} ${p.name} ${p.concentration ?? ''}`.trim()).map((l) => (
          <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="rounded-full border border-line-strong px-4 py-2 text-[13px] tracking-wide text-gold">
            {l.label} ↗
          </a>
        ))}
      </div>

      {matching && <CatalogMatchSheet perfume={p} onClose={() => setMatching(false)} />}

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
      <p className="display text-[28px] tabular-nums">{value}</p>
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
      <p className="eyebrow mb-3">{label}</p>
      {notes.length ? (
        <div className="flex flex-wrap gap-2">
          {notes.map((n) => (
            <span key={n} className="rounded-full border border-line px-3 py-1.5 text-[13.5px] text-text/85 cap-first">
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
