import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DayContext, Weather } from '../domain/types'
import { COLORS, INTENSITIES, OCCASION_ICON, OCCASIONS, SETTINGS, STYLES } from '../domain/labels'
import { recommend, type Recommendation } from '../domain/recommend'
import { fetchWeather, LUGO, weatherLabel } from '../services/weather'
import { useStore } from '../state/store'
import { todayISO } from '../lib/dates'
import { LogSheet } from '../components/LogSheet'
import { Bottle, Button, Chips, Empty, Label, ScoreRing, SectionTitle, Segmented, Sheet, capFirst, cx } from '../components/ui'

const DEFAULT_PREFS: Omit<DayContext, 'date' | 'weather'> = {
  occasion: 'lavoro',
  setting: 'chiuso',
  outfit: { style: 'smart', colors: 'scuri' },
  intensity: 'media',
}

const FALLBACK_WEATHER: Weather = { tempC: 12, humidity: 70, windKmh: 8, source: 'manuale', fetchedAt: new Date(0).toISOString() }

function greeting() {
  const h = new Date().getHours()
  if (h < 6) return 'Buonanotte'
  if (h < 13) return 'Buongiorno'
  if (h < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}

export default function TodayPage() {
  const { data, dispatch } = useStore()
  const prefs = data.todayPrefs ?? DEFAULT_PREFS
  const setPrefs = (p: Partial<typeof prefs>) => dispatch({ type: 'setTodayPrefs', prefs: { ...prefs, ...p } })
  const [loading, setLoading] = useState(false)
  const [weatherError, setWeatherError] = useState<string | null>(null)
  const [editWeather, setEditWeather] = useState(false)
  const [wearing, setWearing] = useState<Recommendation | null>(null)
  const today = todayISO()

  const refresh = useCallback(async () => {
    setLoading(true)
    setWeatherError(null)
    try {
      const w = await fetchWeather(AbortSignal.timeout(8000))
      dispatch({ type: 'setWeather', weather: w })
    } catch {
      setWeatherError(
        data.lastWeather ? 'Offline: uso l’ultimo dato salvato. Puoi inserirlo a mano.' : 'Offline: inserisci il meteo a mano con “Modifica”.',
      )
    } finally {
      setLoading(false)
    }
  }, [dispatch, data.lastWeather])

  useEffect(() => {
    const w = data.lastWeather
    const stale = !w || w.source !== 'manuale' && Date.now() - new Date(w.fetchedAt).getTime() > 30 * 60_000
    if (stale) void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const weather: Weather = data.lastWeather
    ? { ...data.lastWeather, source: data.lastWeather.source === 'online' && weatherError ? 'cache' : data.lastWeather.source }
    : FALLBACK_WEATHER

  const ctx: DayContext = { date: today, weather, ...prefs }
  const result = useMemo(() => recommend(data.perfumes, data.logs, ctx), [data.perfumes, data.logs, JSON.stringify(ctx)]) // eslint-disable-line react-hooks/exhaustive-deps

  const dateLabel = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })
  const [hero, ...alts] = result.top
  const [ctxOpen, setCtxOpen] = useState(false)

  return (
    <div className="rise">
      <header className="px-1 pb-5 pt-3">
        <p className="eyebrow cap-first">{dateLabel}</p>
        <h1 className="display text-[34px]">{greeting()}, Martucc</h1>
      </header>

      {/* Meteo */}
      <div className="card p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[17px] font-semibold">{LUGO.name}</p>
            <p className="mt-1 text-[64px] font-light leading-none tracking-tighter tabular-nums">{Math.round(weather.tempC)}°</p>
            <p className="mt-2 text-[17px] text-muted">{weatherLabel(weather.code) || (data.lastWeather ? 'Inserito a mano' : 'Meteo da inserire')}</p>
          </div>
          <div className="flex flex-col items-end gap-2 pt-1">
            <span className="rounded-full bg-surface-2 px-3 py-1.5 text-[15px]">💧 {weather.humidity}%</span>
            <span className="rounded-full bg-surface-2 px-3 py-1.5 text-[15px]">💨 {weather.windKmh} km/h</span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
          <span className="text-[15px] text-muted">
            {weather.source === 'online' && 'Aggiornato alle ' + new Date(weather.fetchedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
            {weather.source === 'cache' && 'Ultimo dato salvato'}
            {weather.source === 'manuale' && 'Inserito a mano'}
          </span>
          <span className="flex gap-5 text-[16px] font-semibold text-gold">
            <button onClick={() => setEditWeather(true)}>Modifica</button>
            <button onClick={refresh} disabled={loading}>
              {loading ? 'Aggiorno…' : 'Aggiorna'}
            </button>
          </span>
        </div>
        {weatherError && <p className="mt-2 text-[15px] text-warn">{weatherError}</p>}
      </div>

      {/* Contesto */}
      <button onClick={() => setCtxOpen(true)} className="card mt-3 flex w-full items-center gap-4 p-5 text-left transition-transform active:scale-[0.99]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold/15 text-[22px]">{OCCASION_ICON[prefs.occasion]}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[19px] font-semibold">{capFirst(prefs.occasion)}</p>
          <p className="mt-0.5 text-[15px] leading-snug text-muted">
            {capFirst(prefs.setting)} · {prefs.outfit.style}, colori {prefs.outfit.colors} · intensità {prefs.intensity}
          </p>
        </div>
        <span className="text-[24px] text-faint">›</span>
      </button>

      {/* Consigli */}
      <SectionTitle>Da indossare oggi</SectionTitle>
      {!hero ? (
        <Empty
          title="Nessun profumo, per ora"
          text="Importa la tua collezione o aggiungi i profumi che possiedi: il consiglio arriva subito."
          action={
            <Link to="/collezione">
              <Button>Vai alla collezione</Button>
            </Link>
          }
        />
      ) : (
        <>
          <HeroCard rec={hero} onWear={() => setWearing(hero)} />
          {alts.length > 0 && (
            <div className="card mt-3 px-5">
              {alts.map((r, i) => (
                <AltRow key={r.perfume.id} rec={r} rank={i + 2} last={i === alts.length - 1} onWear={() => setWearing(r)} />
              ))}
            </div>
          )}
        </>
      )}

      {result.excluded.length > 0 && (
        <p className="mt-5 px-1 text-[15px] leading-relaxed text-muted">
          Esclusi dai consigli: {result.excluded.map((e) => `${e.perfume.name} (${e.reason})`).join(', ')}.
        </p>
      )}

      <Sheet open={ctxOpen} onClose={() => setCtxOpen(false)} title="La tua giornata">
        <div className="space-y-6">
          <div>
            <Label>Occasione</Label>
            <Chips options={OCCASIONS} value={prefs.occasion} onChange={(v) => setPrefs({ occasion: v })} render={(o) => `${OCCASION_ICON[o]} ${capFirst(o)}`} />
          </div>
          <div>
            <Label>Ambiente</Label>
            <Segmented options={SETTINGS} value={prefs.setting} onChange={(v) => setPrefs({ setting: v })} />
          </div>
          <div>
            <Label>Stile</Label>
            <Chips options={STYLES} value={prefs.outfit.style} onChange={(v) => setPrefs({ outfit: { ...prefs.outfit, style: v } })} />
          </div>
          <div>
            <Label>Colori dell'outfit</Label>
            <Chips options={COLORS} value={prefs.outfit.colors} onChange={(v) => setPrefs({ outfit: { ...prefs.outfit, colors: v } })} />
          </div>
          <div>
            <Label>Intensità</Label>
            <Segmented options={INTENSITIES} value={prefs.intensity} onChange={(v) => setPrefs({ intensity: v })} />
          </div>
          <Button className="w-full" onClick={() => setCtxOpen(false)}>
            Fatto
          </Button>
        </div>
      </Sheet>

      <WeatherSheet open={editWeather} onClose={() => setEditWeather(false)} weather={weather} onSave={(w) => dispatch({ type: 'setWeather', weather: w })} />

      {wearing && (
        <LogSheet
          open
          onClose={() => setWearing(null)}
          initial={{
            perfumeId: wearing.perfume.id,
            date: today,
            occasion: prefs.occasion,
            setting: prefs.setting,
            weather: { tempC: weather.tempC, humidity: weather.humidity, windKmh: weather.windKmh },
            sprays: wearing.sprays,
            durationHours: null,
            compliments: 0,
            outfit: prefs.outfit,
          }}
        />
      )}
    </div>
  )
}

function SprayPill({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 rounded-full bg-gold/15 px-3.5 py-2">
      <span className="flex gap-1">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="h-2 w-2 rounded-full bg-gold" />
        ))}
      </span>
      <span className="text-[16px] font-semibold text-gold">
        {n} {n === 1 ? 'spruzzo' : 'spruzzi'}
      </span>
    </span>
  )
}

function Factors({ rec }: { rec: Recommendation }) {
  return (
    <div className="mt-5 space-y-3.5 rounded-2xl bg-surface-2 p-4">
      <p className="text-[15px] text-muted">Punteggio: base 30, poi</p>
      {rec.factors.map((f) => (
        <div key={f.key} className="flex gap-3 text-[15px] leading-snug">
          <span className={cx('w-12 shrink-0 text-right font-semibold tabular-nums', f.points > 0 ? 'text-good' : f.points < 0 ? 'text-bad' : 'text-muted')}>
            {f.points > 0 ? '+' : ''}
            {f.points}
          </span>
          <div>
            <p className="font-semibold">{f.label}</p>
            <p className="text-muted">{f.detail}</p>
          </div>
        </div>
      ))}
      <p className="pt-1 text-[15px] text-muted">Spruzzi: {rec.spraysReason}</p>
    </div>
  )
}

function HeroCard({ rec, onWear }: { rec: Recommendation; onWear: () => void }) {
  const [open, setOpen] = useState(false)
  const p = rec.perfume
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold text-gold">Il consiglio di oggi</p>
        <ScoreRing score={rec.score} size={48} />
      </div>
      <Link to={`/profumo/${p.id}`} className="mt-3 flex items-center gap-4">
        <Bottle perfume={p} size={96} round={26} />
        <div className="min-w-0">
          <p className="text-[15px] text-muted">{p.brand}</p>
          <p className="text-[26px] font-bold leading-tight tracking-tight">{p.name}</p>
        </div>
      </Link>
      <div className="mt-4">
        <SprayPill n={rec.sprays} />
      </div>
      <p className="mt-4 text-[17px] leading-relaxed text-text/90">{rec.motivation}</p>
      {open && <Factors rec={rec} />}
      <div className="mt-5 flex gap-3">
        <Button className="flex-1" onClick={onWear}>
          Lo indosso
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(!open)}>
          {open ? 'Chiudi' : 'Perché?'}
        </Button>
      </div>
    </div>
  )
}

function AltRow({ rec, rank, last, onWear }: { rec: Recommendation; rank: number; last: boolean; onWear: () => void }) {
  const [open, setOpen] = useState(false)
  const p = rec.perfume
  return (
    <div className={cx('py-4', !last && 'border-b border-line')}>
      <div className="flex cursor-pointer items-center gap-3.5" onClick={() => setOpen(!open)}>
        <Bottle perfume={p} size={46} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-muted">
            {rank}° · {p.brand}
          </p>
          <p className="truncate text-[18px] font-semibold">{p.name}</p>
        </div>
        <ScoreRing score={rec.score} size={40} />
      </div>
      {open && (
        <div className="mt-4">
          <SprayPill n={rec.sprays} />
          <p className="mt-3 text-[16px] leading-relaxed text-text/90">{rec.motivation}</p>
          <Factors rec={rec} />
          <div className="mt-4 flex gap-3">
            <Button className="flex-1 py-3" onClick={onWear}>
              Lo indosso
            </Button>
            <Link to={`/profumo/${p.id}`} className="flex-1">
              <Button variant="secondary" className="w-full py-3">
                Scheda
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

function WeatherSheet({ open, onClose, weather, onSave }: { open: boolean; onClose: () => void; weather: Weather; onSave: (w: Weather) => void }) {
  return open ? <WeatherForm onClose={onClose} weather={weather} onSave={onSave} /> : null
}

function WeatherForm({ onClose, weather, onSave }: { onClose: () => void; weather: Weather; onSave: (w: Weather) => void }) {
  const [t, setT] = useState(String(weather.tempC))
  const [h, setH] = useState(String(weather.humidity))
  const [w, setW] = useState(String(weather.windKmh))
  return (
    <Sheet open onClose={onClose} title="Meteo manuale">
      <p className="mb-4 text-[15px] text-muted">Utile offline o se il meteo di {LUGO.name} non rispecchia dove sarai.</p>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <Label>Temperatura °C</Label>
          <input className="field" inputMode="decimal" type="number" value={t} onChange={(e) => setT(e.target.value)} />
        </div>
        <div>
          <Label>Umidità %</Label>
          <input className="field" inputMode="numeric" type="number" value={h} onChange={(e) => setH(e.target.value)} />
        </div>
        <div>
          <Label>Vento km/h</Label>
          <input className="field" inputMode="numeric" type="number" value={w} onChange={(e) => setW(e.target.value)} />
        </div>
      </div>
      <Button
        className="mt-6 w-full"
        onClick={() => {
          onSave({ tempC: Number(t) || 0, humidity: Number(h) || 0, windKmh: Number(w) || 0, source: 'manuale', fetchedAt: new Date().toISOString() })
          onClose()
        }}
      >
        Usa questi valori
      </Button>
    </Sheet>
  )
}
