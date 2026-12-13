import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import type { Level, Perfume } from '../domain/types'
import { CONCENTRATIONS, FAMILIES, OCCASIONS, SEASONS, STATUSES, STATUS_LABEL } from '../domain/labels'
import { useStore } from '../state/store'
import { uid } from '../lib/dates'
import { Button, Card, Chips, Label, MultiChips, SectionTitle, Segmented, Sheet, Stepper } from '../components/ui'
import { parseFragrantica } from '../domain/fragranticaImport'
import { BackButton } from './PerfumeDetailPage'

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
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteMsg, setPasteMsg] = useState<string | null>(null)
  const [notesText, setNotesText] = useState({
    top: p.notes.top.join(', '),
    heart: p.notes.heart.join(', '),
    base: p.notes.base.join(', '),
  })
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Perfume>(k: K, v: Perfume[K]) => setP((x) => ({ ...x, [k]: v }))

  function applyPaste() {
    const r = parseFragrantica(pasteText)
    const found = r.notes.top.length + r.notes.heart.length + r.notes.base.length
    if (!found && !r.families.length) {
      setPasteMsg('Non ho trovato note nel testo. Copia la parte con la piramide olfattiva o la descrizione.')
      return
    }
    setNotesText({
      top: r.notes.top.join(', ') || notesText.top,
      heart: r.notes.heart.join(', ') || notesText.heart,
      base: r.notes.base.join(', ') || notesText.base,
    })
    setP((x) => ({
      ...x,
      brand: x.brand || r.brand || '',
      name: x.name || r.name || '',
      families: r.families.length ? r.families : x.families,
    }))
    setPasteOpen(false)
    setPasteText('')
    setPasteMsg(null)
  }

  function save() {
    if (!p.brand.trim() || !p.name.trim()) return setError('Brand e nome sono obbligatori.')
    if (p.families.length === 0) return setError('Scegli almeno una famiglia: serve all’algoritmo.')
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
        <button onClick={save} className="py-2 text-[16px] tracking-wide text-gold">
          Salva
        </button>
      </div>
      <h1 className="display pb-2 pt-4 text-[40px]">{existing ? 'Modifica profumo' : 'Nuovo profumo'}</h1>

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
          <Label>Carattere in poche parole</Label>
          <input className="field" value={p.character} onChange={(e) => set('character', e.target.value)} placeholder="Es. dolce e pulito" />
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

      <SectionTitle right={<button onClick={() => setPasteOpen(true)} className="text-[12.5px] tracking-wide text-gold">Incolla da Fragrantica</button>}>Note</SectionTitle>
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
        <div>
          <Label>Voto personale</Label>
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

      <Sheet open={pasteOpen} onClose={() => setPasteOpen(false)} title="Incolla da Fragrantica">
        <p className="mb-3 text-[14px] leading-relaxed text-muted">
          Apri il profumo su Fragrantica, seleziona e copia la descrizione o la piramide olfattiva, poi incollala qui. Il testo viene letto solo sul telefono.
        </p>
        <textarea className="field min-h-40 text-[14px]" value={pasteText} onChange={(e) => setPasteText(e.target.value)} placeholder="Es. Le note di testa sono cardamomo; le note di cuore sono lavanda e iris; le note di base sono vaniglia…" />
        {pasteMsg && <p className="mt-2 text-[13px] text-warn">{pasteMsg}</p>}
        <Button className="mt-4 w-full" onClick={applyPaste}>
          Compila note e famiglie
        </Button>
      </Sheet>

      {error && <p className="mt-4 text-center text-[14px] text-bad">{error}</p>}
      <Button className="mt-6 w-full" onClick={save}>
        Salva profumo
      </Button>
    </div>
  )
}
