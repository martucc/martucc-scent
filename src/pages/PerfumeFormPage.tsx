import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import type { Level, Perfume } from '../domain/types'
import { CONCENTRATIONS, FAMILIES, OCCASIONS, SEASONS, STATUSES, STATUS_LABEL } from '../domain/labels'
import { useStore } from '../state/store'
import { uid } from '../lib/dates'
import { BackButton, Button, Card, Chips, Label, MultiChips, SectionTitle, Segmented, Stepper } from '../components/ui'

function blank(): Perfume {
  return {
    id: uid('p'),
    brand: '',
    name: '',
    concentration: 'EDP',
    bottleMl: 100,
    mlEstimated: 100,
    notes: { top: [], heart: [], base: [] },
    families: [],
    seasons: [],
    occasions: [],
    longevity: 3,
    projection: 3,
    character: '',
    pricePaid: null,
    shop: '',
    purchaseDate: null,
    rating: 7,
    status: 'posseduto',
  }
}

const splitNotes = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

export default function PerfumeFormPage() {
  const { id } = useParams()
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const existing = id ? data.perfumes.find((p) => p.id === id) : undefined
  const draft = (useLocation().state as { draft?: Partial<Perfume> } | null)?.draft
  const [p, setP] = useState<Perfume>(() => (existing ? { ...existing, placeholder: undefined } : { ...blank(), ...draft }))
  const [notesText, setNotesText] = useState({
    top: p.notes.top.join(', '),
    heart: p.notes.heart.join(', '),
    base: p.notes.base.join(', '),
  })
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Perfume>(k: K, v: Perfume[K]) => setP((x) => ({ ...x, [k]: v }))

  function save() {
    if (!p.brand.trim() || !p.name.trim()) return setError('Brand e nome sono obbligatori.')
    if (!p.catalog && p.families.length === 0) return setError('Scegli almeno una famiglia: serve per i consigli.')
    const perfume: Perfume = {
      ...p,
      brand: p.brand.trim(),
      name: p.name.trim(),
      notes: { top: splitNotes(notesText.top), heart: splitNotes(notesText.heart), base: splitNotes(notesText.base) },
      mlEstimated: p.mlEstimated != null && p.bottleMl != null ? Math.min(p.mlEstimated, p.bottleMl) : p.mlEstimated,
    }
    dispatch({ type: 'upsertPerfume', perfume })
    nav(`/profumo/${perfume.id}`, { replace: true })
  }

  return (
    <div className="rise">
      <div className="flex items-center justify-between">
        <BackButton />
        <button onClick={save} className="py-2 text-[16px] text-gold">
          Salva
        </button>
      </div>
      <h1 className="display pb-2 pt-3 text-[30px]">{existing ? 'Modifica' : 'Nuovo profumo'}</h1>
      {p.catalog ? (
        <p className="px-1 text-[15px] leading-relaxed text-muted">Note, accordi, stagioni e durata arrivano dal catalogo. Qui modifichi solo i tuoi dati.</p>
      ) : (
        <p className="px-1 text-[15px] leading-relaxed text-muted">Profumo inserito a mano: compila tu note e profilo. Se esiste nel catalogo, conviene collegarlo dalla sua scheda.</p>
      )}

      <SectionTitle>Identità</SectionTitle>
      <Card className="space-y-4">
        <div>
          <Label>Brand</Label>
          <input className="field" value={p.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Es. Jean Paul Gaultier" />
        </div>
        <div>
          <Label>Nome</Label>
          <input className="field" value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="Es. Le Male Le Parfum" />
        </div>
        <div>
          <Label>Concentrazione</Label>
          <Chips options={['—', ...CONCENTRATIONS] as const} value={p.concentration ?? '—'} onChange={(v) => set('concentration', v === '—' ? null : v)} />
        </div>
        <div>
          <Label>Stato</Label>
          <Chips options={STATUSES} value={p.status} onChange={(v) => set('status', v)} render={(s) => STATUS_LABEL[s]} />
          {p.status === 'in_arrivo' && (
            <input className="field mt-2" value={p.statusNote ?? ''} onChange={(e) => set('statusNote', e.target.value)} placeholder="Nota, es. lo consegna Sabina" />
          )}
        </div>
      </Card>

      <SectionTitle>Flacone</SectionTitle>
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Formato (ml)</Label>
            <input className="field" type="number" inputMode="numeric" value={p.bottleMl ?? ''} onChange={(e) => set('bottleMl', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
          <div>
            <Label>ml stimati rimasti</Label>
            <input className="field" type="number" inputMode="decimal" value={p.mlEstimated ?? ''} onChange={(e) => set('mlEstimated', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
        </div>
      </Card>

      {!p.catalog && (
        <>
      <SectionTitle>Note</SectionTitle>
      <Card className="space-y-4">
        {(['top', 'heart', 'base'] as const).map((k) => (
          <div key={k}>
            <Label>{{ top: 'Testa', heart: 'Cuore', base: 'Fondo' }[k]} · separate da virgola</Label>
            <input className="field" value={notesText[k]} onChange={(e) => setNotesText({ ...notesText, [k]: e.target.value })} />
          </div>
        ))}
      </Card>

      <SectionTitle>Profilo</SectionTitle>
      <Card className="space-y-5">
        <div>
          <Label>Famiglie (la prima scelta è la principale)</Label>
          <MultiChips options={FAMILIES} value={p.families} onChange={(v) => set('families', v)} />
        </div>
        <div>
          <Label>Stagioni</Label>
          <MultiChips options={SEASONS} value={p.seasons} onChange={(v) => set('seasons', v)} />
        </div>
        <div>
          <Label>Occasioni</Label>
          <MultiChips options={OCCASIONS} value={p.occasions} onChange={(v) => set('occasions', v)} />
        </div>
        <div>
          <Label>Longevità</Label>
          <Segmented options={['1', '2', '3', '4', '5'] as const} value={String(p.longevity) as '1'} onChange={(v) => set('longevity', Number(v) as Level)} />
        </div>
        <div>
          <Label>Proiezione</Label>
          <Segmented options={['1', '2', '3', '4', '5'] as const} value={String(p.projection) as '1'} onChange={(v) => set('projection', Number(v) as Level)} />
        </div>
      </Card>
        </>
      )}

      <SectionTitle>Il tuo voto</SectionTitle>
      <Card>
        <div>
          <Label>Quanto ti piace (1-10): pesa nei consigli</Label>
          {p.rating == null ? (
            <Button variant="secondary" onClick={() => set('rating', 7)}>
              Dai un voto
            </Button>
          ) : (
            <Stepper value={p.rating} onChange={(n) => set('rating', n)} min={1} max={10} suffix="/10" />
          )}
        </div>
      </Card>

      <SectionTitle>Acquisto</SectionTitle>
      <Card className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Prezzo pagato €</Label>
            <input
              className="field"
              type="number"
              inputMode="decimal"
              value={p.pricePaid ?? ''}
              onChange={(e) => set('pricePaid', e.target.value === '' ? null : Number(e.target.value))}
            />
          </div>
          <div>
            <Label>Data acquisto</Label>
            <input className="field" type="date" value={p.purchaseDate ?? ''} onChange={(e) => set('purchaseDate', e.target.value || null)} />
          </div>
        </div>
        <div>
          <Label>Negozio</Label>
          <input className="field" value={p.shop} onChange={(e) => set('shop', e.target.value)} placeholder="Es. Sephora Lugo" />
        </div>
      </Card>

      {error && <p className="mt-4 text-center text-[15px] text-bad">{error}</p>}
      <Button className="mt-6 w-full" onClick={save}>
        Salva profumo
      </Button>
    </div>
  )
}
