import { useState } from 'react'
import type { WearLog } from '../domain/types'
import { COLORS, OCCASIONS, SETTINGS, STYLES } from '../domain/labels'
import { isOwned } from '../domain/stats'
import { useStore } from '../state/store'
import { uid } from '../lib/dates'
import { Button, Chips, Label, Segmented, Sheet, Stepper } from './ui'

/** Crea o modifica una voce del diario. */
export function LogSheet({
  open,
  onClose,
  initial,
}: {
  open: boolean
  onClose: () => void
  /** Senza id = nuova voce. */
  initial: Omit<WearLog, 'id'> & { id?: string }
}) {
  return open ? <LogForm key={initial.id ?? 'new'} onClose={onClose} initial={initial} /> : null
}

function LogForm({ onClose, initial }: { onClose: () => void; initial: Omit<WearLog, 'id'> & { id?: string } }) {
  const { data, dispatch } = useStore()
  const [log, setLog] = useState(initial)
  const set = <K extends keyof WearLog>(k: K, v: WearLog[K]) => setLog((l) => ({ ...l, [k]: v }))
  const choices = data.perfumes.filter((p) => isOwned(p) || p.id === log.perfumeId)

  function save() {
    if (!log.perfumeId) return
    if (log.id) dispatch({ type: 'updateLog', log: log as WearLog })
    else dispatch({ type: 'addLog', log: { ...log, id: uid('log') } })
    onClose()
  }

  function remove() {
    if (log.id) dispatch({ type: 'deleteLog', id: log.id })
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={log.id ? 'Modifica utilizzo' : 'Registra utilizzo'}>
      <div className="space-y-5">
        <div>
          <Label>Profumo</Label>
          <select className="field" value={log.perfumeId} onChange={(e) => set('perfumeId', e.target.value)}>
            <option value="">Scegli…</option>
            {choices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} · {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Data</Label>
            <input type="date" className="field" value={log.date} onChange={(e) => set('date', e.target.value)} />
          </div>
          <div>
            <Label>Spruzzi</Label>
            <Stepper value={log.sprays} onChange={(n) => set('sprays', n)} min={1} max={12} />
          </div>
        </div>
        <div>
          <Label>Occasione</Label>
          <Chips options={OCCASIONS} value={log.occasion} onChange={(v) => set('occasion', v)} />
        </div>
        <div>
          <Label>Ambiente</Label>
          <Segmented options={SETTINGS} value={log.setting} onChange={(v) => set('setting', v)} />
        </div>
        <div>
          <Label>Meteo</Label>
          <div className="grid grid-cols-3 gap-2">
            <NumField label="°C" value={log.weather.tempC} onChange={(n) => set('weather', { ...log.weather, tempC: n })} />
            <NumField label="% umid." value={log.weather.humidity} onChange={(n) => set('weather', { ...log.weather, humidity: n })} />
            <NumField label="km/h" value={log.weather.windKmh} onChange={(n) => set('weather', { ...log.weather, windKmh: n })} />
          </div>
        </div>
        <div>
          <Label>Outfit</Label>
          <div className="space-y-2">
            <Chips options={STYLES} value={log.outfit.style} onChange={(v) => set('outfit', { ...log.outfit, style: v })} />
            <Chips options={COLORS} value={log.outfit.colors} onChange={(v) => set('outfit', { ...log.outfit, colors: v })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Durata (ore)</Label>
            <Stepper
              value={log.durationHours ?? 0}
              onChange={(n) => set('durationHours', n === 0 ? null : n)}
              min={0}
              max={24}
            />
          </div>
          <div>
            <Label>Complimenti</Label>
            <Stepper value={log.compliments} onChange={(n) => set('compliments', n)} min={0} max={20} />
          </div>
        </div>
        <div>
          <Label>Note</Label>
          <textarea className="field min-h-20" value={log.note ?? ''} onChange={(e) => set('note', e.target.value)} placeholder="Facoltative" />
        </div>
        <div className="flex gap-3 pt-2">
          {log.id && (
            <Button variant="danger" onClick={remove}>
              Elimina
            </Button>
          )}
          <Button className="flex-1" onClick={save}>
            Salva
          </Button>
        </div>
      </div>
    </Sheet>
  )
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="relative block">
      <input
        type="number"
        inputMode="decimal"
        className="field pr-14"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[14px] text-muted">{label}</span>
    </label>
  )
}
