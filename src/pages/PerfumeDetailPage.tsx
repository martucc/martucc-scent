import { useRef, useState } from 'react'
import { fetchPhoto } from '../services/photos'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../state/store'
import { usageByPerfume } from '../domain/stats'
import { STATUS_LABEL } from '../domain/labels'
import { accordIt, noteIt } from '../domain/italian'
import { formatDay, todayISO } from '../lib/dates'
import { photoToDataUrl } from '../lib/photo'
import { ProfileView, CommunityRating } from '../components/ProfileView'
import { ChooseSheet } from '../components/collection'
import { LogSheet } from '../components/LogSheet'
import { BackButton, Bar, Bottle, Button, Card, Row, SectionTitle, Sheet, StatusBadge, euro } from '../components/ui'

export default function PerfumeDetailPage() {
  const { id } = useParams()
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [photoMenu, setPhotoMenu] = useState(false)
  const [photoErr, setPhotoErr] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [wearing, setWearing] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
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
  const prof = p.catalog?.profile
  const wears = data.logs.filter((l) => l.perfumeId === p.id).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="rise">
      <div className="flex items-center justify-between">
        <BackButton />
        <Link to={`/profumo/${p.id}/modifica`} className="py-2 pl-3 text-[17px] text-gold">
          Modifica
        </Link>
      </div>

      <button onClick={() => setPhotoMenu(true)} className="relative mx-auto mt-2 block aspect-square w-[78%] transition-transform active:scale-[0.985]" aria-label="Foto">
        <div className="pointer-events-none absolute -inset-6 rounded-full opacity-60 blur-3xl" style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--color-gold) 35%, transparent), transparent)' }} />
        <div className="relative h-full w-full">
          <Bottle perfume={p} radius={36} />
        </div>
        <span className="liquid-glass absolute -bottom-2 -right-2 grid h-12 w-12 place-items-center rounded-full">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </span>
      </button>
      {photoErr && <p className="mt-3 text-center text-[14px] text-bad">{photoErr}</p>}
      {p.imageSource === 'obf' && <p className="mt-3 text-center text-[12px] text-muted">Foto: Open Beauty Facts, CC BY-SA</p>}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            dispatch({ type: 'patchPerfume', id: p.id, patch: { image: await photoToDataUrl(f), imageSource: 'mia' } })
            setPhotoErr(null)
          } catch (err) {
            setPhotoErr((err as Error).message)
          }
        }}
      />

      <div className="mt-7 text-center">
        <p className="text-[17px] text-muted">{p.brand}</p>
        <h1 className="display mt-0.5 text-[30px]">{p.name}</h1>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-[15px] text-muted">
          {[p.concentration, p.bottleMl ? `${p.bottleMl} ml` : null, prof?.year].filter(Boolean).join(' · ')}
          <StatusBadge perfume={p} />
        </div>
        {p.character && <p className="mt-3 text-[18px] text-gold">{p.character}</p>}
        {p.status === 'in_arrivo' && (
          <div className="mt-4 flex flex-col items-center gap-2">
            {p.statusNote && <p className="text-[15px] text-muted">{p.statusNote}</p>}
            <Button onClick={() => dispatch({ type: 'patchPerfume', id: p.id, patch: { status: 'posseduto' } })}>È arrivato</Button>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat label="Il tuo voto" value={p.rating != null ? `${p.rating}/10` : '—'} />
        <Stat label="Community" value={prof ? <CommunityRating profile={prof} /> : '—'} />
        <Stat label="Utilizzi" value={String(usage.wears)} />
      </div>
      {p.status === 'posseduto' && (
        <Button className="mt-3 w-full" onClick={() => setWearing(true)}>
          Lo indosso oggi
        </Button>
      )}

      {!prof && (
        <Card className="mt-3">
          <p className="text-[19px] font-semibold">Non ancora collegato al catalogo</p>
          <p className="mt-1 text-[15px] leading-relaxed text-muted">
            {p.match?.status === 'da_scegliere'
              ? 'Ci sono più versioni con questo nome: scegli la tua per avere note, accordi e durata veri.'
              : p.match?.status === 'errore'
                ? `Ultimo tentativo non riuscito: ${p.match.error}`
                : 'Collegalo per avere note, accordi, durata e stagioni dalla community.'}
          </p>
          <Button className="mt-4 w-full" onClick={() => setChoosing(true)}>
            {p.match?.status === 'da_scegliere' ? 'Scegli la versione' : 'Cerca nel catalogo'}
          </Button>
          {(p.notes.top.length > 0 || p.families.length > 0) && (
            <p className="mt-4 text-[14px] leading-relaxed text-faint">
              Dati inseriti a mano: {p.families.join(', ')}
              {p.notes.top.length > 0 && ` · ${[...p.notes.top, ...p.notes.heart, ...p.notes.base].map(noteIt).join(', ')}`}
            </p>
          )}
        </Card>
      )}

      {prof && <ProfileView profile={prof} />}

      <SectionTitle>Il tuo flacone</SectionTitle>
      <Card>
        {pct != null ? (
          <>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[15px] text-muted">Rimasti (stima)</span>
              <span className="text-[26px] font-semibold tabular-nums">
                {Math.round((p.mlEstimated ?? 0) * 10) / 10}
                <span className="text-[15px] text-muted"> / {p.bottleMl} ml</span>
              </span>
            </div>
            <Bar value={p.mlEstimated ?? 0} max={p.bottleMl ?? 0} color={pct < 15 ? 'bg-warn' : 'bg-gold'} />
            <p className="mt-2 text-[14px] text-muted">Ogni spruzzo registrato toglie 0,1 ml.</p>
          </>
        ) : (
          <button onClick={() => nav(`/profumo/${p.id}/modifica`)} className="text-left text-[16px] text-gold">
            Aggiungi formato e ml rimasti ›
          </button>
        )}
        <div className="mt-3 divide-y divide-line border-t border-line">
          <Row label="Prezzo pagato" value={euro(p.pricePaid, 2)} />
          <Row label="Negozio" value={p.shop || '—'} />
          <Row label="Acquistato" value={p.purchaseDate ? formatDay(p.purchaseDate) : '—'} />
          <Row label="Stato" value={STATUS_LABEL[p.status]} />
          {usage.costPerWear != null && usage.wears > 0 && <Row label="Costo per utilizzo" value={euro(usage.costPerWear, 2)} />}
        </div>
      </Card>

      <SectionTitle>Quando l'hai messo</SectionTitle>
      <Card className="py-2">
        {wears.length === 0 ? (
          <p className="py-2 text-[16px] text-muted">Mai registrato. Tocca “Lo indosso oggi” quando lo usi.</p>
        ) : (
          <div className="divide-y divide-line">
            {wears.slice(0, 8).map((l) => (
              <div key={l.id} className="flex items-center justify-between py-3 text-[16px]">
                <span>{formatDay(l.date)}</span>
                <span className="text-muted">
                  {l.occasion} · {l.sprays} spruzzi{l.compliments ? ` · ${l.compliments} complimenti` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {prof && (
        <p className="mt-6 px-1 text-[13px] leading-relaxed text-faint">
          Collegato a “{prof.brand} {prof.name}” ({p.catalog?.how === 'scelto' ? 'scelto da te' : 'trovato in automatico'}).{' '}
          <button className="text-gold" onClick={() => setChoosing(true)}>
            Cambia
          </button>
          {prof.accords.length > 0 && ` · Accordo principale: ${accordIt(prof.accords[0].name).toLowerCase()}`}
        </p>
      )}

      <div className="mt-8">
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
      </div>

      <Sheet open={photoMenu} title="Foto" onClose={() => setPhotoMenu(false)}>
        <div className="space-y-3">
          {p.imageSource !== 'negozio' && p.imageSource !== 'obf' && (
            <Button
              className="w-full"
              disabled={photoBusy}
              onClick={async () => {
                setPhotoBusy(true)
                const photo = await fetchPhoto(prof?.name || p.name, prof?.brand || p.brand)
                setPhotoBusy(false)
                if (photo) {
                  dispatch({ type: 'patchPerfume', id: p.id, patch: photo })
                  setPhotoErr(null)
                  setPhotoMenu(false)
                } else setPhotoErr('Nessuna foto del flacone trovata online: puoi scattarla tu.')
              }}
            >
              {photoBusy ? 'Cerco la foto…' : 'Cerca la foto del flacone'}
            </Button>
          )}
          <Button
            className="w-full"
            onClick={() => {
              setPhotoMenu(false)
              fileRef.current?.click()
            }}
          >
            Scatta o scegli una foto
          </Button>
          {p.image && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                dispatch({ type: 'patchPerfume', id: p.id, patch: { image: undefined, imageSource: undefined } })
                setPhotoMenu(false)
              }}
            >
              Rimuovi foto
            </Button>
          )}
          <p className="text-center text-[14px] leading-relaxed text-muted">La foto resta solo sul telefono. Senza foto vedi il flacone disegnato con il colore del profumo.</p>
        </div>
      </Sheet>
      {choosing && <ChooseSheet perfume={p} onClose={() => setChoosing(false)} />}
      {wearing && (
        <LogSheet
          open
          onClose={() => setWearing(false)}
          initial={{
            perfumeId: p.id,
            date: todayISO(),
            occasion: data.todayPrefs?.occasion ?? 'lavoro',
            setting: data.todayPrefs?.setting ?? 'chiuso',
            weather: { tempC: data.lastWeather?.tempC ?? 12, humidity: data.lastWeather?.humidity ?? 70, windKmh: data.lastWeather?.windKmh ?? 5 },
            sprays: 3,
            durationHours: null,
            compliments: 0,
            outfit: data.todayPrefs?.outfit ?? { style: 'smart', colors: 'scuri' },
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="card p-4 text-center">
      <p className="text-[21px] font-bold tabular-nums">{value}</p>
      <p className="mt-0.5 text-[13px] text-muted">{label}</p>
    </div>
  )
}
