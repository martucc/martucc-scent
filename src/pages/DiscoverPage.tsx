import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../state/store'
import { noteCoverage, offerLinks, purchaseSuggestions } from '../domain/insights'
import { Card, Empty, PageHeader, SectionTitle, cx } from '../components/ui'

export default function DiscoverPage() {
  const { data } = useStore()
  const notes = noteCoverage(data.perfumes)
  const suggestions = purchaseSuggestions(data.perfumes).slice(0, 4)
  const [selected, setSelected] = useState<string | null>(null)
  const sel = notes.find((n) => n.note === selected)
  const max = Math.max(1, ...notes.map((n) => n.perfumes.length))

  return (
    <div className="rise">
      <PageHeader eyebrow="Catalogo, note e prossimi acquisti" title="Scopri" />

      <Link to="/catalogo" className="card relative block overflow-hidden p-6 transition-transform active:scale-[0.99]">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gold/20 blur-3xl" />
        <p className="eyebrow text-gold">Catalogo</p>
        <p className="display mt-2 text-[30px]">Cerca tra oltre 126.000 profumi</p>
        <p className="mt-1 text-[14px] text-muted">Note, accordi e aggiunta alla collezione con un tocco.</p>
      </Link>

      <SectionTitle right={<span className="text-[13px] text-muted">{notes.length} note</span>}>Note della collezione</SectionTitle>
      {notes.length === 0 ? (
        <Empty title="Nessuna nota" text="Aggiungi le note ai tuoi profumi per vedere la mappa." />
      ) : (
        <Card>
          <div className="flex flex-wrap gap-2">
            {notes.map((n) => {
              const strength = n.perfumes.length / max
              return (
                <button
                  key={n.note}
                  onClick={() => setSelected(selected === n.note ? null : n.note)}
                  className={cx(
                    'rounded-full px-3 py-1.5 cap-first transition-all',
                    selected === n.note ? 'bg-gold text-ink' : strength > 0.66 ? 'bg-gold/25 text-gold' : strength > 0.33 ? 'bg-gold/12 text-text' : 'bg-surface-2 text-text/75',
                  )}
                  style={{ fontSize: 13 + strength * 4 }}
                >
                  {n.note}
                  {n.perfumes.length > 1 && <span className="ml-1 opacity-60">{n.perfumes.length}</span>}
                </button>
              )
            })}
          </div>
          {sel && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-[13px] text-muted">
                <span className="cap-first">{sel.note}</span> è in:
              </p>
              {sel.perfumes.map((p) => (
                <Link key={p.id} to={`/profumo/${p.id}`} className="block py-1 text-[15px] text-gold">
                  {p.brand} · {p.name}
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}

      <SectionTitle>Prossimo acquisto</SectionTitle>
      <p className="-mt-1 mb-3 px-1 text-[14px] text-muted">Profili che mancano alla tua collezione, calcolati da famiglie, stagioni e occasioni che già copri.</p>
      {suggestions.length === 0 ? (
        <Empty title="Collezione completa" text="Copri già tutti i profili principali. Ottimo lavoro." />
      ) : (
        <div className="space-y-3">
          {suggestions.map((s, i) => (
            <Card key={s.archetype.id} className={cx(i === 0 && 'border-gold/30')}>
              <p className="eyebrow text-gold">{i === 0 ? 'Priorità' : 'Da valutare'}</p>
              <p className="display mt-2 text-[26px]">{s.archetype.title}</p>
              <p className="mt-1 text-[13px] cap-first text-muted">
                {s.archetype.families.join(' · ')} — {s.archetype.seasons.join(', ')}
              </p>
              <ul className="mt-3 space-y-1 text-[14px] text-text/85">
                {s.reasons.map((r) => (
                  <li key={r}>• {r}</li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to={`/catalogo?q=${encodeURIComponent(s.archetype.catalogQuery)}`} className="rounded-full bg-gold px-3.5 py-1.5 text-[12.5px] font-medium tracking-wide text-ink">
                  Cerca nel catalogo
                </Link>
                {offerLinks(s.archetype.query).map((l) => (
                  <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="rounded-full border border-line-strong px-3.5 py-1.5 text-[12.5px] tracking-wide text-gold">
                    Offerte su {l.label} ↗
                  </a>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
