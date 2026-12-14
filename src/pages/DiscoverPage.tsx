import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Suggestion, WishItem } from '../domain/types'
import { useStore } from '../state/store'
import { computeSuggestions, lovedPerfumes, tasteNotes } from '../services/discover'
import { CatalogError, search, type SearchHit } from '../services/scentrev'
import { noteIt } from '../domain/italian'
import { stars } from '../domain/catalogProfile'
import { Button, Empty, PageHeader, PerfumeArt, SectionTitle, Spinner, cx } from '../components/ui'

const KIND: Record<Suggestion['kind'], { label: string; icon: string }> = {
  simile: { label: 'Simile ai tuoi preferiti', icon: '♥' },
  dna: { label: 'Il tuo DNA olfattivo', icon: '✦' },
  stagione: { label: 'Per la stagione scoperta', icon: '◐' },
}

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
  const disc = data.discover
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const linked = data.perfumes.filter((p) => p.catalog)
  const notes = tasteNotes(lovedPerfumes(data.perfumes)).slice(0, 5)

  async function run() {
    setBusy('Analizzo la tua collezione…')
    setError(null)
    try {
      const r = await computeSuggestions(key, data.perfumes, wishlist, data.settings?.audience ?? 'uomo', setBusy)
      dispatch({ type: 'patch', patch: { discover: { at: new Date().toISOString(), summary: r.summary, items: r.items } } })
      if (!r.items.length) setError('Nessun candidato convincente questa volta. Riprova più tardi o vota i tuoi profumi preferiti.')
    } catch (e) {
      setError(e instanceof CatalogError ? e.message : (e as Error).message)
    } finally {
      setBusy(null)
    }
  }

  function toggleWish(s: { slug: string; name: string; brand: string; image?: string }) {
    const has = wishlist.some((w) => w.slug === s.slug)
    const next: WishItem[] = has ? wishlist.filter((w) => w.slug !== s.slug) : [{ slug: s.slug, name: s.name, brand: s.brand, image: s.image, addedAt: new Date().toISOString() }, ...wishlist]
    dispatch({ type: 'patch', patch: { wishlist: next } })
  }

  const [hero, ...rest] = disc?.items ?? []

  return (
    <div className="rise">
      <PageHeader eyebrow="Il tuo prossimo profumo" title="Scopri" />

      {!key ? (
        <Empty icon="🔑" title="Serve la chiave del catalogo" text="I consigli arrivano dal catalogo ScentRev (126.000 profumi). Inserisci la tua chiave in Profilo." action={<Button onClick={() => nav('/profilo')}>Vai al Profilo</Button>} />
      ) : linked.length < 3 ? (
        <Empty icon="🧭" title="Prima la tua collezione" text="Collega almeno 3 profumi al catalogo: da lì capisco i tuoi gusti e cerco quello giusto per te." action={<Button onClick={() => nav('/collezione')}>Vai alla collezione</Button>} />
      ) : (
        <>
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
            <p className="relative mt-3 text-[15px] leading-relaxed text-muted">
              Le note che tornano di più nei profumi che ami. Le uso per cercare il prossimo, insieme a quelli che la community trova simili e alla stagione dove sei più scoperto.
            </p>
            <Button className="relative mt-5 w-full" onClick={run} disabled={!!busy}>
              {busy ? (
                <span className="flex items-center justify-center gap-2.5">
                  <Spinner className="h-4 w-4 border-black/25 border-t-black" /> {busy}
                </span>
              ) : disc ? (
                'Cerca di nuovo'
              ) : (
                'Trova il mio prossimo profumo'
              )}
            </Button>
            {disc && !busy && <p className="relative mt-2 text-center text-[13px] text-faint">Ultima ricerca: {new Date(disc.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} · circa 10 chiamate al catalogo</p>}
          </div>
          {error && <p className="mt-3 rounded-2xl bg-bad/10 p-4 text-[15px] text-bad">{error}</p>}

          {hero && (
            <>
              <SectionTitle>Il più adatto a te</SectionTitle>
              <SuggestionHero s={hero} wished={wishlist.some((w) => w.slug === hero.slug)} onWish={() => toggleWish(hero)} />
            </>
          )}
          {rest.length > 0 && (
            <>
              <SectionTitle>Altre idee</SectionTitle>
              <div className="space-y-3">
                {rest.map((s) => (
                  <SuggestionRow key={s.slug} s={s} wished={wishlist.some((w) => w.slug === s.slug)} onWish={() => toggleWish(s)} />
                ))}
              </div>
            </>
          )}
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
          {KIND[s.kind].icon} {KIND[s.kind].label}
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
            {KIND[s.kind].icon} {KIND[s.kind].label}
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
