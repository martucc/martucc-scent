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
  const wornToday = data.logs.filter((l) => l.date === today)
  const wornNames = wornToday.map((l) => data.perfumes.find((p) => p.id === l.perfumeId)?.name).filter(Boolean)

  return (
    <div className="rise">
      <header className="flex items-start justify-between gap-3 px-1 pb-5 pt-2">
        <div>
          <p className="eyebrow cap-first">{dateLabel}</p>
          <h1 className="display text-[34px]">{greeting()}</h1>
        </div>
        <button onClick={() => setEditWeather(true)} className="card mt-1 flex items-center gap-2 rounded-full px-4 py-2.5 transition-transform active:scale-95">
          <span className="text-[20px]">{weatherEmoji(weather.code)}</span>
          <span className="text-[19px] font-semibold tabular-nums">{Math.round(weather.tempC)}°</span>
        </button>
      </header>

      <Chips
        options={[...OCCASIONS]}
        value={prefs.occasion}
        onChange={(v) => setPrefs({ occasion: v })}
        render={(o) => `${OCCASION_ICON[o]}  ${capFirst(o)}`}
      />
      <button onClick={() => setCtxOpen(true)} className="mt-3 px-1 text-[15px] text-muted">
        {capFirst(prefs.setting)} · {prefs.outfit.style}, {prefs.outfit.colors} · intensità {prefs.intensity} <span className="text-gold">Cambia</span>
      </button>

      {wornNames.length > 0 && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-good/10 px-4 py-3 text-[16px]">
          <span className="text-good">✓</span>
          <span>
            Oggi indossi <b>{wornNames.join(', ')}</b>
          </span>
        </div>
      )}

      <div className="mt-5">
        {!hero ? (
          <Empty
            icon="🧴"
            title="Nessun profumo, per ora"
            text="Importa la tua collezione o aggiungi i profumi che possiedi: il consiglio arriva subito."
            action={
              <Link to="/collezione">
                <Button>Vai alla collezione</Button>
              </Link>
            }
          />
        ) : (
          <HeroCard rec={hero} onWear={() => setWearing(hero)} />
        )}
      </div>

      {alts.length > 0 && (
        <>
          <SectionTitle>In alternativa</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {alts.slice(0, 2).map((r) => (
              <AltCard key={r.perfume.id} rec={r} onWear={() => setWearing(r)} />
            ))}
          </div>
        </>
      )}

      <p className="mt-6 px-1 text-[14px] leading-relaxed text-faint">
        {LUGO.name} · {weatherLabel(weather.code) || 'meteo inserito a mano'}
        {weather.source === 'online' && ` · aggiornato alle ${new Date(weather.fetchedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`}
        {weatherError ? ` · ${weatherError}` : ''}
        {result.excluded.length > 0 && ` · Esclusi: ${result.excluded.map((e) => `${e.perfume.name} (${e.reason.toLowerCase()})`).join(', ')}`}
      </p>

      <Sheet open={ctxOpen} onClose={() => setCtxOpen(false)} title="La tua giornata">
        <div className="space-y-6">
          <div>
            <Label>Dove sarai</Label>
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
            <Label>Quanto vuoi farti sentire</Label>
            <Segmented options={INTENSITIES} value={prefs.intensity} onChange={(v) => setPrefs({ intensity: v })} />
          </div>
          <Button className="w-full" onClick={() => setCtxOpen(false)}>
            Fatto
          </Button>
        </div>
      </Sheet>

      <WeatherSheet
        open={editWeather}
        onClose={() => setEditWeather(false)}
        weather={weather}
        loading={loading}
        onRefresh={refresh}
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

function weatherEmoji(code?: number) {
  if (code == null) return '🌡️'
  if (code === 0) return '☀️'
  if (code <= 2) return '🌤️'
  if (code === 3) return '☁️'
  if (code <= 48) return '🌫️'
  if (code <= 67 || (code >= 80 && code <= 82)) return '🌧️'
  if (code <= 77 || code === 85 || code === 86) return '❄️'
  return '⛈️'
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
    <div className="card overflow-hidden p-0">
      <Link to={`/profumo/${p.id}`} className="relative block">
        <div className="aspect-[4/3] w-full">
          <Bottle perfume={p} radius={0} />
        </div>
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1c1c1e] to-transparent" />
        <span className="liquid-glass absolute left-4 top-4 rounded-full px-3.5 py-1.5 text-[14px] font-semibold">Il consiglio di oggi</span>
        <span className="absolute right-4 top-4">
          <ScoreRing score={rec.score} size={48} />
        </span>
      </Link>
      <div className="px-5 pb-5">
        <p className="text-[16px] text-muted">{p.brand}</p>
        <p className="text-[28px] font-bold leading-tight tracking-tight">{p.name}</p>
        <div className="mt-3">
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
    </div>
  )
}

function AltCard({ rec, onWear }: { rec: Recommendation; onWear: () => void }) {
  const p = rec.perfume
  return (
    <div className="card flex flex-col p-2.5 pb-3.5">
      <Link to={`/profumo/${p.id}`} className="relative block aspect-square">
        <Bottle perfume={p} radius={18} />
        <span className="absolute right-2 top-2">
          <ScoreRing score={rec.score} size={38} />
        </span>
      </Link>
      <p className="mt-3 truncate px-1 text-[14px] text-muted">{p.brand}</p>
      <p className="line-clamp-2 min-h-[2.6em] px-1 text-[16px] font-semibold leading-snug">{p.name}</p>
      <button onClick={onWear} className="mx-1 mt-2.5 rounded-full bg-surface-2 py-2.5 text-[15px] font-semibold text-gold">
        Lo indosso · {rec.sprays}
      </button>
    </div>
  )
}

function WeatherSheet({
  open,
  onClose,
  weather,
  onSave,
  onRefresh,
  loading,
}: {
  open: boolean
  onClose: () => void
  weather: Weather
  onSave: (w: Weather) => void
  onRefresh: () => void
  loading: boolean
}) {
  return open ? <WeatherForm onClose={onClose} weather={weather} onSave={onSave} onRefresh={onRefresh} loading={loading} /> : null
}

function WeatherForm({ onClose, weather, onSave, onRefresh, loading }: { onClose: () => void; weather: Weather; onSave: (w: Weather) => void; onRefresh: () => void; loading: boolean }) {
  const [t, setT] = useState(String(weather.tempC))
  const [h, setH] = useState(String(weather.humidity))
  const [w, setW] = useState(String(weather.windKmh))
  return (
    <Sheet open onClose={onClose} title={`Meteo · ${LUGO.name}`}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-[56px] font-light leading-none tracking-tighter tabular-nums">{Math.round(weather.tempC)}°</p>
          <p className="mt-2 text-[16px] text-muted">
            {weatherLabel(weather.code) || 'Inserito a mano'} · 💧 {weather.humidity}% · 💨 {weather.windKmh} km/h
          </p>
        </div>
        <Button variant="secondary" className="py-2.5 text-[15px]" onClick={onRefresh} disabled={loading}>
          {loading ? 'Aggiorno…' : 'Aggiorna'}
        </Button>
      </div>
      <p className="mb-3 text-[15px] text-muted">Oppure inseriscilo a mano (utile offline o se sarai altrove):</p>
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
