import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DayContext, Weather } from '../domain/types'
import { COLORS, INTENSITIES, OCCASION_ICON, OCCASIONS, SETTINGS, STYLES } from '../domain/labels'
import { recommend, type Recommendation } from '../domain/recommend'
import { fetchWeather, LUGO, weatherIcon, weatherLabel } from '../services/weather'
import { useStore } from '../state/store'
import { todayISO } from '../lib/dates'
import { LogSheet } from '../components/LogSheet'
import { Bottle, Button, Card, Chips, Empty, Label, ScoreRing, SectionTitle, Segmented, Sheet, capFirst, cx } from '../components/ui'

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

  return (
    <div className="rise">
      <header className="px-1 pb-5 pt-2">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">{dateLabel}</p>
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">
          {greeting()}, <span className="gold-text">Martucc</span>
        </h1>
      </header>

      {/* Meteo */}
      <Card className="relative overflow-hidden">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/15 blur-3xl" />
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[15px] font-medium text-muted">{LUGO.name}</p>
            <p className="mt-1 text-[56px] font-light leading-none tracking-tighter tabular-nums">
              {Math.round(weather.tempC)}°
            </p>
            <p className="mt-2 text-[15px] text-text/80">
              {weatherLabel(weather.code) || (data.lastWeather ? 'Inserito a mano' : 'Meteo non ancora disponibile')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[40px] leading-none text-gold">{weatherIcon(weather.code)}</p>
            <p className="mt-3 text-[13px] text-muted">Umidità {weather.humidity}%</p>
            <p className="text-[13px] text-muted">Vento {weather.windKmh} km/h</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <p className="text-[12px] text-muted">
            {weather.source === 'online' && 'Aggiornato ' + new Date(weather.fetchedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
            {weather.source === 'cache' && 'Ultimo dato salvato'}
            {weather.source === 'manuale' && 'Inserimento manuale'}
          </p>
          <div className="flex gap-4 text-[14px] font-semibold text-gold">
            <button onClick={() => setEditWeather(true)}>Modifica</button>
            <button onClick={refresh} disabled={loading}>
              {loading ? 'Aggiorno…' : 'Aggiorna'}
            </button>
          </div>
        </div>
        {weatherError && <p className="mt-2 text-[12px] text-warn">{weatherError}</p>}
      </Card>

      {/* Contesto */}
      <SectionTitle>La tua giornata</SectionTitle>
      <Card className="space-y-5">
        <div>
          <Label>Occasione</Label>
          <Chips options={OCCASIONS} value={prefs.occasion} onChange={(v) => setPrefs({ occasion: v })} render={(o) => `${OCCASION_ICON[o]} ${capFirst(o)}`} />
        </div>
        <div>
          <Label>Ambiente</Label>
          <Segmented options={SETTINGS} value={prefs.setting} onChange={(v) => setPrefs({ setting: v })} />
        </div>
        <div>
          <Label>Outfit</Label>
          <div className="space-y-2">
            <Chips options={STYLES} value={prefs.outfit.style} onChange={(v) => setPrefs({ outfit: { ...prefs.outfit, style: v } })} />
            <Chips options={COLORS} value={prefs.outfit.colors} onChange={(v) => setPrefs({ outfit: { ...prefs.outfit, colors: v } })} render={(c) => `colori ${c}`} />
          </div>
        </div>
        <div>
          <Label>Intensità</Label>
          <Segmented options={INTENSITIES} value={prefs.intensity} onChange={(v) => setPrefs({ intensity: v })} />
        </div>
      </Card>

      {/* Consigli */}
      <SectionTitle>Da indossare oggi</SectionTitle>
      {result.top.length === 0 ? (
        <Empty
          title="Nessun profumo disponibile"
          text="Aggiungi i profumi che possiedi per ricevere un consiglio."
          action={
            <Link to="/profumo/nuovo">
              <Button>Aggiungi profumo</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {result.top.map((r, i) => (
            <RecommendationCard key={r.perfume.id} rec={r} rank={i + 1} onWear={() => setWearing(r)} />
          ))}
        </div>
      )}

      {result.excluded.length > 0 && (
        <p className="mt-4 px-1 text-[13px] leading-relaxed text-muted">
          Esclusi dai consigli: {result.excluded.map((e) => `${e.perfume.name} (${e.reason})`).join(', ')}.
        </p>
      )}

      <WeatherSheet
        open={editWeather}
        onClose={() => setEditWeather(false)}
        weather={weather}
        onSave={(w) => dispatch({ type: 'setWeather', weather: w })}
      />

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

function RecommendationCard({ rec, rank, onWear }: { rec: Recommendation; rank: number; onWear: () => void }) {
  const [open, setOpen] = useState(false)
  const p = rec.perfume
  return (
    <Card className={cx(rank === 1 && 'border-gold/30')}>
      <div className="flex gap-4">
        <Link to={`/profumo/${p.id}`} className="shrink-0">
          <Bottle perfume={p} size={rank === 1 ? 60 : 48} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-gold">
            {rank === 1 ? 'Il consiglio di oggi' : `Alternativa ${rank - 1}`}
          </p>
          <Link to={`/profumo/${p.id}`}>
            <p className="truncate text-[13px] text-muted">{p.brand}</p>
            <p className={cx('font-semibold leading-tight tracking-tight', rank === 1 ? 'text-[22px]' : 'text-[18px]')}>{p.name}</p>
          </Link>
        </div>
        <ScoreRing score={rec.score} size={rank === 1 ? 56 : 46} />
      </div>

      <div className="mt-4 flex items-center gap-3">
        <span className="shrink-0 whitespace-nowrap rounded-full bg-gold/15 px-3 py-1.5 text-[14px] font-semibold text-gold">
          {rec.sprays} {rec.sprays === 1 ? 'spruzzo' : 'spruzzi'}
        </span>
        <span className="text-[12px] text-muted">{rec.spraysReason}</span>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-text/90">{rec.motivation}</p>

      {open && (
        <div className="mt-4 space-y-2.5 border-t border-line pt-4">
          <p className="text-[12px] text-muted">Base 30 punti, poi:</p>
          {rec.factors.map((f) => (
            <div key={f.key} className="flex gap-3 text-[13px]">
              <span
                className={cx(
                  'w-12 shrink-0 text-right font-semibold tabular-nums',
                  f.points > 0 ? 'text-good' : f.points < 0 ? 'text-bad' : 'text-muted',
                )}
              >
                {f.points > 0 ? '+' : ''}
                {f.points}
              </span>
              <span className="w-20 shrink-0 font-medium">{f.label}</span>
              <span className="text-muted">{f.detail}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <Button variant="secondary" className="flex-1 py-2.5 text-[15px]" onClick={() => setOpen(!open)}>
          {open ? 'Chiudi' : 'Perché?'}
        </Button>
        <Button className="flex-1 py-2.5 text-[15px]" onClick={onWear}>
          Lo indosso
        </Button>
      </div>
    </Card>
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
      <p className="mb-4 text-[14px] text-muted">Utile offline o se il meteo di {LUGO.name} non rispecchia dove sarai.</p>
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
