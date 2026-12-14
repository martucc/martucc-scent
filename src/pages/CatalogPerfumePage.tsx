// Scheda di un profumo del catalogo che (ancora) non è nella collezione.
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { WishItem } from '../domain/types'
import { useStore } from '../state/store'
import { applyProfile, stars } from '../domain/catalogProfile'
import { fromSimple } from '../domain/importCollection'
import { getProfile, type CatalogProfile } from '../services/scentrev'
import { findPhoto } from '../services/photos'
import { ProfileView } from '../components/ProfileView'
import { BackButton, Button, PerfumeArt, Spinner, cx } from '../components/ui'
import { hueForSuggestion } from './DiscoverPage'

const cache = new Map<string, { profile: CatalogProfile; image?: string }>()

export default function CatalogPerfumePage() {
  const { slug = '' } = useParams()
  const { data, dispatch } = useStore()
  const nav = useNavigate()
  const key = data.settings?.scentrevKey ?? ''
  const fromSuggestions = Object.values(data.discoverRuns ?? {}).flatMap((r) => r.items).find((s) => s.slug === slug)
  const owned = data.perfumes.find((p) => p.catalog?.slug === slug)
  const initial = cache.get(slug) ?? (fromSuggestions?.profile ? { profile: fromSuggestions.profile, image: fromSuggestions.image } : owned?.catalog ? { profile: owned.catalog.profile, image: owned.image } : undefined)
  const [entry, setEntry] = useState(initial)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (owned) {
      nav(`/profumo/${owned.id}`, { replace: true })
      return
    }
    if (entry) return
    let alive = true
    ;(async () => {
      try {
        const profile = await getProfile(key, slug)
        const image = (await findPhoto(profile.name, profile.brand))?.url
        const e = { profile, image }
        cache.set(slug, e)
        if (alive) setEntry(e)
      } catch (err) {
        if (alive) setError((err as Error).message)
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const wishlist = data.wishlist ?? []
  const wished = wishlist.some((w) => w.slug === slug)

  if (!entry)
    return (
      <div>
        <BackButton />
        <div className="mt-20 flex flex-col items-center gap-4 text-center">
          {error ? <p className="max-w-xs text-[16px] text-bad">{error}</p> : <Spinner className="h-7 w-7" />}
          {!error && <p className="text-[16px] text-muted">Carico la scheda…</p>}
        </div>
      </div>
    )

  const { profile: p, image } = entry
  const st = stars(p.rating)

  function toggleWish() {
    const next: WishItem[] = wished ? wishlist.filter((w) => w.slug !== slug) : [{ slug, name: p.name, brand: p.brand, image, addedAt: new Date().toISOString() }, ...wishlist]
    dispatch({ type: 'patch', patch: { wishlist: next } })
  }

  function addOwned() {
    const base = { ...fromSimple({ brand: p.brand, name: p.name, status: 'owned' }), id: `p-${slug}-${Date.now().toString(36)}`, image }
    const perfume = applyProfile(base, p, 'scelto')
    dispatch({ type: 'upsertPerfume', perfume })
    if (wished) dispatch({ type: 'patch', patch: { wishlist: wishlist.filter((w) => w.slug !== slug) } })
    nav(`/profumo/${perfume.id}`, { replace: true })
  }

  return (
    <div className="rise">
      <BackButton />
      <div className="relative mx-auto mt-2 aspect-square w-[78%]">
        <PerfumeArt name={p.name} brand={p.brand} image={image} hue={hueForSuggestion({ profile: p })} radius={36} />
      </div>
      <div className="mt-7 text-center">
        <p className="text-[17px] text-muted">{p.brand}</p>
        <h1 className="display mt-0.5 text-[30px]">{p.name}</h1>
        <p className="mt-2 text-[15px] text-muted">
          {[p.year, st != null ? `${st.toLocaleString('it-IT')} ★ · ${(p.ratingVotes ?? 0).toLocaleString('it-IT')} voti` : null].filter(Boolean).join(' · ')}
        </p>
      </div>
      {fromSuggestions && (
        <div className="card mt-5 p-5">
          <p className="text-[14px] font-semibold uppercase tracking-wider text-gold">Perché te lo consiglio</p>
          <ul className="mt-3 space-y-2">
            {fromSuggestions.reasons.map((r) => (
              <li key={r} className="flex gap-2.5 text-[16px] leading-snug">
                <span className="mt-[3px] text-[13px] text-gold">●</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 flex gap-3">
        <button onClick={toggleWish} className={cx('flex-1 rounded-full py-3.5 text-[17px] font-semibold', wished ? 'bg-gold text-black' : 'bg-surface-2')}>
          {wished ? '♥ In lista' : '♡ Lo voglio'}
        </button>
        <Button variant="secondary" className="flex-1" onClick={addOwned}>
          Ce l'ho
        </Button>
      </div>
      <ProfileView profile={p} />
    </div>
  )
}
