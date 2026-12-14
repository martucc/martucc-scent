// Voto alla collezione: numero grande, sei criteri, commento e consigli che portano dove serve.
import { Link } from 'react-router-dom'
import type { Review } from '../domain/review'
import { cx } from './ui'

const fmt = (v: number) => v.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const tone = (v: number) => (v >= 7.5 ? 'bg-good' : v >= 5.5 ? 'bg-warn' : 'bg-bad')

export function ReviewCard({ review }: { review: Review }) {
  const pct = review.score / 10
  const size = 112
  const r = (size - 10) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-gold/15 blur-3xl" />
      <p className="relative text-[14px] font-semibold uppercase tracking-wider text-gold">Voto alla collezione</p>
      <div className="relative mt-4 flex items-center gap-5">
        <div className="relative shrink-0 text-gold" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth="8" />
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${pct * c} ${c}`} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-text">{fmt(review.score)}</span>
            <span className="mt-1 text-[13px] font-medium text-muted">su 10</span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[24px] font-bold leading-tight tracking-tight">{review.verdict}</p>
          <p className="mt-1 text-[15px] leading-snug text-muted">
            Calcolato su {review.count} profumi con la scheda del catalogo{review.missing ? `; ${review.missing} senza scheda ${review.missing === 1 ? 'non conta' : 'non contano'}` : ''}.
          </p>
        </div>
      </div>

      <div className="relative mt-6 space-y-3.5">
        {review.criteria.map((cr) => (
          <div key={cr.id}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-semibold">{cr.label}</span>
              <span className="text-[16px] font-semibold tabular-nums">{fmt(cr.score)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className={cx('h-full rounded-full', tone(cr.score))} style={{ width: `${cr.score * 10}%` }} />
            </div>
            <p className="mt-1 text-[13px] text-muted">{cr.note}</p>
          </div>
        ))}
        {!review.criteria.some((c) => c.id === 'uso') && <p className="text-[13px] text-faint">L'uso entra nel voto quando registri almeno 15 utilizzi in due mesi.</p>}
      </div>
    </div>
  )
}

export function ReviewComment({ review }: { review: Review }) {
  return (
    <div className="card p-5">
      {review.comment.map((t, i) => (
        <p key={i} className={cx('text-[17px] leading-relaxed', i > 0 && 'mt-3')}>
          {t}
        </p>
      ))}
    </div>
  )
}

export function ReviewAdvice({ review }: { review: Review }) {
  return (
    <div className="space-y-3">
      {review.advice.map((a, i) => (
        <div key={i} className="card flex gap-4 p-4">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/15 text-[15px] font-bold text-gold">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold leading-snug">{a.title}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">{a.text}</p>
            {a.to && (
              <Link to={a.to} className="mt-2.5 inline-flex rounded-full bg-surface-2 px-3.5 py-2 text-[14px] font-semibold text-gold">
                {a.cta ?? 'Apri'} ›
              </Link>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
