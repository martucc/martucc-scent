// Scheda del catalogo (dati della community ScentRev), usata per i profumi della collezione e per quelli da scoprire.
import { Link } from 'react-router-dom'
import type { CatalogProfile } from '../services/scentrev'
import { accordIt, noteIt } from '../domain/italian'
import { LEVEL_WORD, stars } from '../domain/catalogProfile'
import { Card, Meter, SectionTitle } from './ui'
import { offerLinks } from '../domain/insights'

const SEASONS = [
  { k: 'spring', label: 'Primavera', icon: '🌸' },
  { k: 'summer', label: 'Estate', icon: '☀️' },
  { k: 'fall', label: 'Autunno', icon: '🍂' },
  { k: 'winter', label: 'Inverno', icon: '❄️' },
] as const

const ACCORD_COLOR: [RegExp, string][] = [
  [/vanilla|sweet|caramel|honey|tonka/i, '#d9a95b'],
  [/warm.?spicy|cinnamon/i, '#d0714a'],
  [/fresh.?spicy|spicy/i, '#d98b5f'],
  [/amber|balsamic/i, '#c88a3c'],
  [/tobacco|leather|coffee|oud|smoky/i, '#9a6a48'],
  [/citrus/i, '#e2c64a'],
  [/aquatic|marine|ozonic/i, '#4f97d6'],
  [/fresh/i, '#7cc7dc'],
  [/aromatic|lavender|herbal/i, '#978ee0'],
  [/iris|violet|powdery/i, '#b9a3de'],
  [/rose|floral|tuberose|white/i, '#e08fb0'],
  [/fruity|cherry/i, '#e0707f'],
  [/green/i, '#72b86f'],
  [/woody|earthy|mossy|patchouli/i, '#a8825c'],
  [/musk/i, '#c9c1b8'],
]
const accordColor = (n: string) => ACCORD_COLOR.find(([re]) => re.test(n))?.[1] ?? '#8e8e93'

export function CommunityRating({ profile }: { profile: CatalogProfile }) {
  const st = stars(profile.rating)
  if (st == null) return null
  return (
    <span>
      <span className="font-bold">{st.toLocaleString('it-IT')}</span>
      <span className="text-warn"> ★</span>
    </span>
  )
}

export function ProfileView({ profile, showOffers = true }: { profile: CatalogProfile; showOffers?: boolean }) {
  const accords = [...profile.accords].sort((a, b) => b.pct - a.pct).slice(0, 8)
  const layers = [
    { label: 'Testa', notes: profile.notes.top },
    { label: 'Cuore', notes: profile.notes.heart },
    { label: 'Fondo', notes: profile.notes.base },
  ].filter((l) => l.notes.length)
  const night = profile.night
  return (
    <>
      {accords.length > 0 && (
        <>
          <SectionTitle>Accordi</SectionTitle>
          <Card className="space-y-3">
            {accords.map((a) => (
              <div key={a.name} className="flex items-center gap-3">
                <span className="w-[42%] truncate text-[16px]">{accordIt(a.name)}</span>
                <div className="h-6 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full" style={{ width: `${a.pct}%`, background: accordColor(a.name) }} />
                </div>
              </div>
            ))}
          </Card>
        </>
      )}

      {layers.length > 0 && (
        <>
          <SectionTitle>Piramide olfattiva</SectionTitle>
          <Card className="space-y-5">
            {layers.map((l) => (
              <div key={l.label}>
                <p className="mb-2 text-[14px] font-semibold uppercase tracking-wider text-muted">{l.label}</p>
                <div className="flex flex-wrap gap-2">
                  {l.notes.map((n) => (
                    <span key={n} className="rounded-full bg-surface-2 px-3.5 py-2 text-[15px]">
                      {noteIt(n)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Come si comporta</SectionTitle>
      <Card className="space-y-5">
        <Meter label="Durata" value={profile.longevity} text={LEVEL_WORD(profile.longevity)} />
        <Meter label="Scia" value={profile.sillage} text={LEVEL_WORD(profile.sillage)} />
        {night != null && (
          <div>
            <div className="mb-1.5 flex justify-between text-[15px]">
              <span>☀️ Giorno</span>
              <span>Sera 🌙</span>
            </div>
            <div className="relative h-2 rounded-full bg-gradient-to-r from-[#5a6b85] to-[#2a2348]">
              <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#1c1c1e] bg-gold" style={{ left: `${night * 100}%` }} />
            </div>
          </div>
        )}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {SEASONS.map((s) => {
            const v = profile.seasons[s.k] ?? 0
            return (
              <div key={s.k} className="flex flex-col items-center">
                <div className="relative flex h-20 w-full items-end overflow-hidden rounded-2xl bg-surface-2">
                  <div className="w-full rounded-2xl bg-gold/80" style={{ height: `${Math.max(6, v * 100)}%`, opacity: 0.35 + v * 0.65 }} />
                  <span className="absolute inset-x-0 top-2 text-center text-[18px]">{s.icon}</span>
                </div>
                <p className="mt-1.5 text-[13px] text-muted">{s.label}</p>
              </div>
            )
          })}
        </div>
        {profile.ratingVotes != null && (
          <p className="text-[13px] text-faint">Dati della community ScentRev · {profile.ratingVotes.toLocaleString('it-IT')} voti</p>
        )}
      </Card>

      {profile.remindsOf.length > 0 && (
        <>
          <SectionTitle>Ricorda</SectionTitle>
          <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5">
            {profile.remindsOf.slice(0, 8).map((r) => (
              <Link key={r.slug} to={`/catalogo/${r.slug}`} className="card w-40 shrink-0 p-4">
                <p className="line-clamp-2 min-h-[2.6em] text-[16px] font-semibold leading-snug">{r.name}</p>
                <p className="mt-1 truncate text-[13px] capitalize text-muted">{r.slug.split('-').slice(0, 2).join(' ')}</p>
                <p className="mt-2 text-[14px] text-gold">{Math.round(r.ratio * 100)}% simile</p>
              </Link>
            ))}
          </div>
        </>
      )}

      {showOffers && (
        <>
          <SectionTitle>Miglior prezzo</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {offerLinks(`${profile.brand} ${profile.name}`).map((l) => (
              <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="rounded-full bg-surface px-4 py-2.5 text-[15px] font-semibold text-gold">
                {l.label} ↗
              </a>
            ))}
          </div>
        </>
      )}
    </>
  )
}
