import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type { DiscoverRun, Suggestion, WishItem } from '../domain/types'
import { useStore } from '../state/store'
import {
  LONGEVITY_STEPS,
  OCCASIONS,
  PRESETS,
  SEASONS,
  SILLAGE_STEPS,
  STYLES,
  describeQuery,
  lovedPerfumes,
  runDiscovery,
  tasteNotes,
  type DiscoverQuery,
  type Level,
} from '../services/discover'
import { CatalogError, search, type SearchHit } from '../services/scentrev'
import { noteIt } from '../domain/italian'
import { stars } from '../domain/catalogProfile'
import { Button, Empty, PageHeader, PerfumeArt, SectionTitle, Segmented, Spinner, cx } from '../components/ui'

const CUSTOM = 'su-misura'
const OLD_TAGS: Record<string, string> = { simile: 'Simile ai tuoi preferiti', dna: 'Il tuo DNA', stagione: 'Stagione scoperta' }
const tagOf = (k: string) => OLD_TAGS[k] ?? k

export function hueForSuggestion(s: { profile?: Suggestion['profile'] }) {
  const a = s.profile?.accords?.[0]?.name ?? ''
  if (/vanilla|sweet|tonka|caramel/i.test(a)) return '#d9a95b'
  if (/spicy|cinnamon/i.test(a)) return '#c0653f'
  if (/amber/i.test(a)) return '#c88a3c'
  if (/aquatic|marine|fresh|citrus/i.test(a)) return '#4f97d6'
  if (/aromatic|lavender/i.test(a)) return '#8f86d8'
  if (/woody|leather|tobacco/i.test(a)) return '#9a7652'
  return '#8ec5ff'
}

export default function DiscoverPage() {
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const key = data.settings?.scentrevKey ?? ''
  const wishlist = data.wishlist ?? []
  const runs: Record<string, DiscoverRun> = { ...(data.discover && !data.discoverRuns?.dna ? { dna: data.discover } : {}), ...(data.discoverRuns ?? {}) }
  const [params] = useSearchParams()
  const wanted = params.get('modo')
  const [mode, setMode] = useState<string>(wanted && (PRESETS.some((p) => p.id === wanted) || wanted === CUSTOM) ? wanted : 'dna')
  const [custom, setCustom] = useState<DiscoverQuery>(runs[CUSTOM]?.query ?? { season: 'summer', sillage: 2 })
  const [busy, setBusy] = useState<{ mode: string; text: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const linked = data.perfumes.filter((p) => p.catalog)
  const notes = tasteNotes(lovedPerfumes(data.perfumes)).slice(0, 5)

  const preset = PRESETS.find((p) => p.id === mode)
  const run = runs[mode]

  async function start(id: string, query: DiscoverQuery) {
    if (busy) return
    setBusy({ mode: id, text: 'Cerco nel catalogo…' })
    setError(null)
    try {
      const r = await runDiscovery(key, query, data.perfumes, wishlist, data.settings?.audience ?? 'uomo', (text) => setBusy({ mode: id, text }))
      const entry: DiscoverRun = { at: new Date().toISOString(), summary: r.summary, items: r.items, ...(id === CUSTOM ? { query } : {}) }
      dispatch({ type: 'patch', patch: { discoverRuns: { ...(data.discoverRuns ?? {}), [id]: entry } } })
      if (!r.items.length) setError('Nessun profumo convincente con questi criteri. Prova ad allargare la ricerca.')
    } catch (e) {
      setError(e instanceof CatalogError ? e.message : (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  // arrivando da un consiglio del Profilo (?modo=fresco): mostra subito quella ricerca
  useEffect(() => {
    if (!wanted || !key) return
    document.getElementById('risultati')?.scrollIntoView({ block: 'start' })
    const p = PRESETS.find((x) => x.id === wanted)
    if (p && !runs[wanted] && linked.length >= 3) void start(wanted, p.query)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted])

  function choose(id: string) {
    setMode(id)
    setError(null)
    const p = PRESETS.find((x) => x.id === id)
    if (p && !runs[id] && !busy) void start(id, p.query)
  }

  function toggleWish(s: { slug: string; name: string; brand: string; image?: string }) {
    const has = wishlist.some((w) => w.slug === s.slug)
    const next: WishItem[] = has ? wishlist.filter((w) => w.slug !== s.slug) : [{ slug: s.slug, name: s.name, brand: s.brand, image: s.image, addedAt: new Date().toISOString() }, ...wishlist]
    dispatch({ type: 'patch', patch: { wishlist: next } })
  }

  const [hero, ...rest] = run?.items ?? []
  const loading = busy?.mode === mode

  return (
    <div className="rise">
      <PageHeader eyebrow="Il tuo prossimo profumo" title="Scopri" />

      {!key ? (
        <Empty icon="🔑" title="Serve la chiave del catalogo" text="I consigli arrivano dal catalogo ScentRev (126.000 profumi). Inserisci la tua chiave in Profilo." action={<Button onClick={() => nav('/profilo')}>Vai al Profilo</Button>} />
      ) : linked.length < 3 ? (
        <Empty icon="🧭" title="Prima la tua collezione" text="Collega almeno 3 profumi al catalogo: da lì capisco i tuoi gusti e cerco quello giusto per te." action={<Button onClick={() => nav('/collezione')}>Vai alla collezione</Button>} />
      ) : (
        <>
          {notes.length > 0 && (
            <div className="card relative overflow-hidden p-5">
              <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
              <p className="relative text-[14px] font-semibold uppercase tracking-wider text-gold">Il tuo DNA olfattivo</p>
              <div className="relative mt-3 flex flex-wrap gap-2">
                {notes.map((n) => (
                  <span key={n} className="rounded-full bg-white/10 px-3.5 py-2 text-[16px] font-medium">
                    {noteIt(n)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <SectionTitle>Cosa cerchi?</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            {PRESETS.map((p) => (
              <ModeTile key={p.id} icon={p.icon} title={p.title} subtitle={p.subtitle} active={mode === p.id} spinning={busy?.mode === p.id} done={!!runs[p.id]} onClick={() => choose(p.id)} />
            ))}
            <ModeTile icon="🎛️" title="Su misura" subtitle="Stagione, occasione, scia, durata" active={mode === CUSTOM} spinning={busy?.mode === CUSTOM} done={!!runs[CUSTOM]} onClick={() => choose(CUSTOM)} />
          </div>

          {mode === CUSTOM && <QueryBuilder value={custom} onChange={setCustom} busy={!!busy} onSearch={() => start(CUSTOM, custom)} />}

          <div id="risultati" className="mt-9 px-1">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[22px] font-bold tracking-tight">{preset ? `${preset.icon} ${preset.title}` : `🎛️ ${run?.query ? describeQuery(run.query) : 'Su misura'}`}</h2>
                {run && !loading && (preset && !preset.query.base ? preset.subtitle : run.summary) && <p className="mt-1 text-[15px] leading-snug text-muted">{preset && !preset.query.base ? preset.subtitle : run.summary}</p>}
              </div>
              {run && !loading && preset && (
                <button onClick={() => start(mode, preset.query)} disabled={!!busy} className="shrink-0 rounded-full bg-surface-2 px-3.5 py-2 text-[14px] font-semibold text-gold disabled:opacity-40">
                  Rifai
                </button>
              )}
            </div>
          </div>

          {loading && (
            <div className="card mt-3 flex items-center gap-3 p-5 text-[16px] text-muted">
              <Spinner className="h-5 w-5" /> {busy!.text}
            </div>
          )}
          {error && !loading && <p className="mt-3 rounded-2xl bg-bad/10 p-4 text-[15px] text-bad">{error}</p>}
          {!run && !loading && preset && (
            <Button className="mt-3 w-full" onClick={() => start(mode, preset.query)} disabled={!!busy}>
              Cerca
            </Button>
          )}
          {!run && !loading && !preset && <p className="mt-2 px-1 text-[15px] text-muted">Scegli i filtri qui sopra e tocca Cerca.</p>}

          {hero && !loading && (
            <div className="mt-3">
              <SuggestionHero s={hero} wished={wishlist.some((w) => w.slug === hero.slug)} onWish={() => toggleWish(hero)} />
            </div>
          )}
          {rest.length > 0 && !loading && (
            <div className="mt-3 space-y-3">
              {rest.map((s) => (
                <SuggestionRow key={s.slug} s={s} wished={wishlist.some((w) => w.slug === s.slug)} onWish={() => toggleWish(s)} />
              ))}
            </div>
          )}
          {run && !loading && <p className="mt-3 text-center text-[13px] text-faint">Ricerca del {new Date(run.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} · circa 12 chiamate al catalogo</p>}
        </>
      )}

      {wishlist.length > 0 && (
        <>
          <SectionTitle>Da provare</SectionTitle>
          <div className="card divide-y divide-line px-4 py-1">
            {wishlist.map((w) => (
              <Link key={w.slug} to={`/catalogo/${w.slug}`} className="flex items-center gap-3 py-3">
                <PerfumeArt name={w.name} brand={w.brand} image={w.image} hue="#8ec5ff" size={44} radius={12} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-semibold">{w.name}</p>
                  <p className="truncate text-[14px] text-muted">{w.brand}</p>
                </div>
                <span className="text-[20px] text-faint">›</span>
              </Link>
            ))}
          </div>
        </>
      )}

      {key && <CatalogSearch apiKey={key} />}
    </div>
  )
}

function ModeTile({ icon, title, subtitle, active, spinning, done, onClick }: { icon: string; title: string; subtitle: string; active: boolean; spinning: boolean; done: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cx('card relative flex min-h-[118px] flex-col items-start p-4 text-left transition-transform active:scale-[0.97]', active && 'ring-2 ring-gold')}
    >
      <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-white/8 text-[21px]">{icon}</span>
      <span className="mt-3 text-[16px] font-semibold leading-tight">{title}</span>
      <span className="mt-0.5 text-[13px] leading-snug text-muted">{subtitle}</span>
      {spinning ? <Spinner className="absolute right-3.5 top-3.5 h-4 w-4" /> : done && <span className="absolute right-4 top-4 h-2 w-2 rounded-full bg-gold" />}
    </button>
  )
}

function ChipRow<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value?: T; onChange: (v?: T) => void }) {
  return (
    <div className="mt-5 first:mt-0">
      <p className="mb-2 text-[14px] font-semibold uppercase tracking-wider text-faint">{label}</p>
      <div className="flex flex-wrap gap-2">
        {[{ id: undefined, label: 'Qualsiasi' }, ...options].map((o) => (
          <button
            key={o.id ?? 'any'}
            onClick={() => onChange(o.id as T | undefined)}
            className={cx('rounded-full px-3.5 py-2 text-[15px] font-medium transition-colors', value === o.id ? 'bg-gold text-black' : 'bg-surface-2 text-text')}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function LevelPicker({ label, steps, value, onChange }: { label: string; steps: readonly string[]; value: Level; onChange: (v: Level) => void }) {
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-[14px] font-semibold uppercase tracking-wider text-faint">{label}</p>
        <p className="text-[15px] font-semibold text-gold">{steps[value]}</p>
      </div>
      <Segmented
        options={['0', '1', '2', '3'] as const}
        value={String(value) as '0' | '1' | '2' | '3'}
        onChange={(v) => onChange(Number(v) as Level)}
        render={(v) => (
          <span className="flex h-6 items-end justify-center gap-[3px]" aria-label={steps[Number(v)]}>
            {v === '0' ? (
              <span className="text-[14px]">Tutte</span>
            ) : (
              [1, 2, 3].map((b) => <span key={b} className={cx('w-[5px] rounded-full', b <= Number(v) ? 'bg-current' : 'bg-current opacity-25')} style={{ height: 6 + b * 5 }} />)
            )}
          </span>
        )}
      />
    </div>
  )
}

function QueryBuilder({ value, onChange, busy, onSearch }: { value: DiscoverQuery; onChange: (q: DiscoverQuery) => void; busy: boolean; onSearch: () => void }) {
  const set = (patch: Partial<DiscoverQuery>) => onChange({ ...value, ...patch })
  return (
    <div className="card mt-3 p-5">
      <ChipRow label="Stagione" options={SEASONS} value={value.season} onChange={(season) => set({ season })} />
      <ChipRow label="Occasione" options={OCCASIONS} value={value.occasion} onChange={(occasion) => set({ occasion })} />
      <ChipRow label="Stile" options={STYLES} value={value.style} onChange={(style) => set({ style })} />
      <LevelPicker label="Scia" steps={SILLAGE_STEPS} value={value.sillage ?? 0} onChange={(sillage) => set({ sillage })} />
      <LevelPicker label="Durata" steps={LONGEVITY_STEPS} value={value.longevity ?? 0} onChange={(longevity) => set({ longevity })} />
      <Button className="mt-6 w-full" onClick={onSearch} disabled={busy}>
        Cerca
      </Button>
    </div>
  )
}

function Reasons({ s }: { s: Suggestion }) {
  return (
    <ul className="mt-3 space-y-2">
      {s.reasons.map((r) => (
        <li key={r} className="flex gap-2.5 text-[16px] leading-snug">
          <span className="mt-[3px] text-[13px] text-gold">●</span>
          <span>{r}</span>
        </li>
      ))}
    </ul>
  )
}

function WishButton({ wished, onWish, className }: { wished: boolean; onWish: () => void; className?: string }) {
  return (
    <button onClick={onWish} className={cx('rounded-full px-4 py-3 text-[16px] font-semibold transition-transform active:scale-95', wished ? 'bg-gold text-black' : 'bg-surface-2 text-text', className)}>
      {wished ? '♥ In lista' : '♡ Lo voglio'}
    </button>
  )
}

function SuggestionHero({ s, wished, onWish }: { s: Suggestion; wished: boolean; onWish: () => void }) {
  const st = stars(s.profile?.rating)
  return (
    <div className="card overflow-hidden p-0">
      <Link to={`/catalogo/${s.slug}`} className="relative block aspect-[4/3]">
        <PerfumeArt name={s.name} brand={s.brand} image={s.image} hue={hueForSuggestion(s)} radius={0} />
        <span className="liquid-glass absolute left-4 top-4 rounded-full px-3.5 py-1.5 text-[14px] font-semibold">
          {tagOf(s.kind)}
        </span>
      </Link>
      <div className="p-5">
        <p className="text-[16px] text-muted">{s.brand}</p>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[27px] font-bold leading-tight tracking-tight">{s.name}</p>
          {st != null && <span className="shrink-0 text-[18px] font-bold">{st.toLocaleString('it-IT')}<span className="text-warn"> ★</span></span>}
        </div>
        <Reasons s={s} />
        <div className="mt-5 flex gap-3">
          <WishButton wished={wished} onWish={onWish} className="flex-1" />
          <Link to={`/catalogo/${s.slug}`} className="flex-1">
            <Button variant="secondary" className="w-full py-3 text-[16px]">
              Scheda
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

function SuggestionRow({ s, wished, onWish }: { s: Suggestion; wished: boolean; onWish: () => void }) {
  const st = stars(s.profile?.rating)
  return (
    <div className="card p-4">
      <Link to={`/catalogo/${s.slug}`} className="flex gap-4">
        <PerfumeArt name={s.name} brand={s.brand} image={s.image} hue={hueForSuggestion(s)} size={84} radius={20} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-gold">
            {tagOf(s.kind)}
          </p>
          <p className="mt-0.5 truncate text-[14px] text-muted">{s.brand}</p>
          <p className="text-[19px] font-bold leading-tight">{s.name}</p>
          {st != null && <p className="mt-0.5 text-[14px] text-muted">{st.toLocaleString('it-IT')} ★</p>}
        </div>
      </Link>
      <Reasons s={{ ...s, reasons: s.reasons.filter((r) => !r.includes('★')) }} />
      <WishButton wished={wished} onWish={onWish} className="mt-4 w-full py-2.5 text-[15px]" />
    </div>
  )
}

function CatalogSearch({ apiKey }: { apiKey: string }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <>
      <SectionTitle>Cerca nel catalogo</SectionTitle>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!q.trim()) return
          setLoading(true)
          setErr(null)
          try {
            setHits(await search(apiKey, q.trim()))
          } catch (er) {
            setErr((er as Error).message)
          } finally {
            setLoading(false)
          }
        }}
      >
        <input className="field flex-1" placeholder="Qualsiasi profumo" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button className="px-5 py-3" disabled={loading}>
          {loading ? '…' : 'Cerca'}
        </Button>
      </form>
      {err && <p className="mt-3 text-[15px] text-bad">{err}</p>}
      {hits && (
        <div className="card mt-3 divide-y divide-line px-4 py-1">
          {hits.length === 0 && <p className="py-4 text-[16px] text-muted">Nessun risultato.</p>}
          {hits.map((h) => (
            <Link key={h.slug} to={`/catalogo/${h.slug}`} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-semibold">{h.name}</p>
                <p className="truncate text-[14px] capitalize text-muted">{h.brand ?? h.slug.replace(/-/g, ' ')}</p>
              </div>
              <span className="text-[20px] text-faint">›</span>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
