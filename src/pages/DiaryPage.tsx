import { useState } from 'react'
import type { WearLog } from '../domain/types'
import { isOwned } from '../domain/stats'
import { useStore } from '../state/store'
import { formatDay, todayISO } from '../lib/dates'
import { LogSheet } from '../components/LogSheet'
import { Bottle, Button, Card, Empty, PageHeader, PlusButton } from '../components/ui'

export default function DiaryPage() {
  const { data } = useStore()
  const [editing, setEditing] = useState<(Omit<WearLog, 'id'> & { id?: string }) | null>(null)
  const byId = new Map(data.perfumes.map((p) => [p.id, p]))
  const logs = [...data.logs].sort((a, b) => b.date.localeCompare(a.date))

  const groups = new Map<string, WearLog[]>()
  for (const l of logs) {
    const key = new Date(l.date + 'T12:00:00').toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })
    groups.set(key, [...(groups.get(key) ?? []), l])
  }

  function newLog() {
    const first = data.perfumes.find(isOwned)
    const w = data.lastWeather
    setEditing({
      perfumeId: first?.id ?? '',
      date: todayISO(),
      occasion: data.todayPrefs?.occasion ?? 'lavoro',
      setting: data.todayPrefs?.setting ?? 'chiuso',
      weather: { tempC: w?.tempC ?? 12, humidity: w?.humidity ?? 70, windKmh: w?.windKmh ?? 8 },
      sprays: 3,
      durationHours: null,
      compliments: 0,
      outfit: data.todayPrefs?.outfit ?? { style: 'smart', colors: 'neutri' },
    })
  }

  return (
    <div className="rise">
      <PageHeader
        eyebrow={logs.length === 1 ? "1 utilizzo registrato" : `${logs.length} utilizzi registrati`}
        title="Diario"
        action={
          <PlusButton label="Nuovo utilizzo" onClick={newLog} />
        }
      />
      {logs.length === 0 ? (
        <Empty
          title="Ancora nessun utilizzo"
          text="Tocca “Lo indosso” nella schermata Oggi o aggiungi una voce qui. Il diario migliora i consigli."
          action={<Button onClick={newLog}>Registra utilizzo</Button>}
        />
      ) : (
        [...groups.entries()].map(([month, items]) => (
          <section key={month} className="mb-6">
            <h2 className="mb-2 px-1 text-[20px] font-bold cap-first">{month}</h2>
            <div className="space-y-2">
              {items.map((l) => {
                const p = byId.get(l.perfumeId)
                return (
                  <Card key={l.id} className="p-4" onClick={() => setEditing(l)}>
                    <div className="flex gap-3">
                      {p && <Bottle perfume={p} size={36} />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-[18px] font-semibold">{p?.name ?? 'Profumo eliminato'}</p>
                          <span className="shrink-0 text-[14px] text-muted">{formatDay(l.date)}</span>
                        </div>
                        <p className="mt-0.5 text-[15px] cap-first text-muted">
                          {l.occasion} · {l.setting} · {Math.round(l.weather.tempC)}°C, {l.weather.humidity}%
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[14px]">
                          <Tag>{l.sprays} spruzzi</Tag>
                          {l.durationHours != null && <Tag>{l.durationHours} h</Tag>}
                          {l.compliments > 0 && <Tag gold>✦ {l.compliments} complimenti</Tag>}
                          <Tag>
                            {l.outfit.style}, {l.outfit.colors}
                          </Tag>
                        </div>
                        {l.note && <p className="mt-2 text-[15px] text-text/75">{l.note}</p>}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>
        ))
      )}
      {editing && <LogSheet open onClose={() => setEditing(null)} initial={editing} />}
    </div>
  )
}

function Tag({ children, gold }: { children: React.ReactNode; gold?: boolean }) {
  return <span className={`rounded-full px-2.5 py-1 cap-first ${gold ? 'border border-gold/40 text-gold' : 'border border-line text-text/70'}`}>{children}</span>
}
