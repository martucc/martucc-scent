import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DayContext, Weather } from '../domain/types'
import { COLORS, INTENSITIES, OCCASIONS, SETTINGS, STYLES } from '../domain/labels'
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
      <header className="px-1 pb-8 pt-4">
        <p className="eyebrow mb-3">{dateLabel}</p>
        <h1 className="display text-[46px]">
          {greeting()},<br />
          <em className="text-gold">Martucc</em>
        </h1>
      </header>

      {/* Meteo */}
      <section className="px-1">
        <div className="flex items-end justify-between">
          <div>
            <p className="eyebrow">{LUGO.name}</p>
            <p className="display mt-1 text-[72px] leading-none tabular-nums">{Math.round(weather.tempC)}°</p>
          </div>
          <div className="pb-2 text-right text-[13px] leading-6 text-muted">
            <p className="text-text/85">{weatherLabel(weather.code) || (data.lastWeather ? 'Inserito a mano' : 'Meteo da inserire')}</p>
            <p>Umidità {weather.humidity}%</p>
            <p>Vento {weather.windKmh} km/h</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-[12px]">
          <span className="text-muted">
            {weather.source === 'online' && 'Aggiornato alle ' + new Date(weather.fetchedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
            {weather.source === 'cache' && 'Ultimo dato salvato'}
            {weather.source === 'manuale' && 'Inserimento manuale'}
          </span>
          <span className="flex gap-5 tracking-wide text-gold">
            <button onClick={() => setEditWeather(true)}>Modifica</button>
            <button onClick={refresh} disabled={loading}>
              {loading ? 'Aggiorno…' : 'Aggiorna'}
            </button>
          </span>
        </div>
        {weatherError && <p className="mt-2 text-[12px] text-warn">{weatherError}</p>}
      </section>

      <div className="hairline my-7" />

      {/* Contesto */}
      <button onClick={() => setCtxOpen(true)} className="card flex w-full items-center justify-between p-5 text-left active:scale-[0.99] transition-transform">
        <div>
          <p className="eyebrow mb-2">La tua giornata</p>
          <p className="display text-[24px] leading-tight">
            {capFirst(prefs.occasion)}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            Ambiente {prefs.setting} · {prefs.outfit.style}, colori {prefs.outfit.colors} · intensità {prefs.intensity}
          </p>
        </div>
        <span className="text-[22px] text-gold">›</span>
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
          <div className="mt-3 space-y-3">
            {alts.map((r, i) => (
              <AltCard key={r.perfume.id} rec={r} rank={i + 2} onWear={() => setWearing(r)} />
            ))}
          </div>
        </>
      )}

      {result.excluded.length > 0 && (
        <p className="mt-6 px-1 text-[12px] leading-relaxed text-muted">
          Esclusi dai consigli: {result.excluded.map((e) => `${e.perfume.name} (${e.reason})`).join(', ')}.
        </p>
      )}

      <Sheet open={ctxOpen} onClose={() => setCtxOpen(false)} title="La tua giornata">
        <div className="space-y-6">
          <div>
            <Label>Occasione</Label>
            <Chips options={OCCASIONS} value={prefs.occasion} onChange={(v) => setPrefs({ occasion: v })}  />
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
            Mostra i consigli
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

function SprayDots({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex gap-1">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={cx('h-1.5 w-1.5 rounded-full', i < n ? 'bg-gold' : 'bg-faint/60')} />
        ))}
      </span>
      <span className="text-[13px] text-text/85">
        {n} {n === 1 ? 'spruzzo' : 'spruzzi'}
      </span>
    </span>
  )
}

function Factors({ rec }: { rec: Recommendation }) {
  return (
    <div className="mt-5 space-y-3 border-t border-line pt-5">
      <p className="text-[12px] text-muted">Base 30 punti, poi:</p>
      {rec.factors.map((f) => (
        <div key={f.key} className="flex gap-3 text-[13px] leading-snug">
          <span className={cx('w-11 shrink-0 text-right tabular-nums', f.points > 0 ? 'text-good' : f.points < 0 ? 'text-bad' : 'text-muted')}>
            {f.points > 0 ? '+' : ''}
            {f.points}
          </span>
          <span className="w-20 shrink-0 text-text/85">{f.label}</span>
          <span className="text-muted">{f.detail}</span>
        </div>
      ))}
      <p className="pt-1 text-[12px] text-muted">Spruzzi: {rec.spraysReason}</p>
    </div>
  )
}

function HeroCard({ rec, onWear }: { rec: Recommendation; onWear: () => void }) {
  const [open, setOpen] = useState(false)
  const p = rec.perfume
  return (
    <div className="card relative overflow-hidden p-6">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold/10 blur-3xl" />
      <div className="flex items-start justify-between">
        <p className="eyebrow text-gold">N° 1 · Il profumo di oggi</p>
        <ScoreRing score={rec.score} size={44} />
      </div>
      <Link to={`/profumo/${p.id}`} className="mt-4 flex items-end gap-5">
        <Bottle perfume={p} size={66} />
        <div className="min-w-0 pb-1">
          <p className="eyebrow mb-1.5">{p.brand}</p>
          <p className="display text-[34px]">{p.name}</p>
        </div>
      </Link>
      <p className="display mt-6 text-[20px] italic leading-snug text-text/90">{rec.motivation}</p>
      <div className="mt-5">
        <SprayDots n={rec.sprays} />
      </div>
      {open && <Factors rec={rec} />}
      <div className="mt-6 flex gap-2">
        <Button className="flex-1" onClick={onWear}>
          Lo indosso
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => setOpen(!open)}>
          {open ? 'Chiudi' : 'Perché'}
        </Button>
      </div>
    </div>
  )
}

function AltCard({ rec, rank, onWear }: { rec: Recommendation; rank: number; onWear: () => void }) {
  const [open, setOpen] = useState(false)
  const p = rec.perfume
  return (
    <div className="card p-5">
      <div className="flex items-center gap-4" onClick={() => setOpen(!open)}>
        <span className="display w-7 text-[22px] text-muted">{rank}</span>
        <Bottle perfume={p} size={34} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-1">{p.brand}</p>
          <p className="display truncate text-[23px]">{p.name}</p>
        </div>
        <ScoreRing score={rec.score} size={38} />
      </div>
      {open && (
        <>
          <p className="display mt-4 text-[17px] italic leading-snug text-text/85">{rec.motivation}</p>
          <div className="mt-4">
            <SprayDots n={rec.sprays} />
          </div>
          <Factors rec={rec} />
          <div className="mt-5 flex gap-2">
            <Button className="flex-1 py-2.5" onClick={onWear}>
              Lo indosso
            </Button>
            <Link to={`/profumo/${p.id}`} className="flex-1">
              <Button variant="secondary" className="w-full py-2.5">
                Scheda
              </Button>
            </Link>
          </div>
        </>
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
