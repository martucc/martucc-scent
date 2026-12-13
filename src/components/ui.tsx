import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Level, Perfume } from '../domain/types'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function capFirst(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('card p-5', onClick && 'cursor-pointer transition-transform active:scale-[0.99]', className)}>
      {children}
    </div>
  )
}

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4 px-1 pb-5 pt-3">
      <div>
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="display text-[34px]">{title}</h1>
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-8 flex items-baseline justify-between px-1">
      <h2 className="text-[22px] font-bold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-[15px] font-medium text-muted">{children}</p>
}

/** Pulsante circolare con icona "+". */
export function PlusButton({ onClick, label }: { onClick?: () => void; label: string }) {
  return (
    <span
      role="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full bg-surface-2 text-gold transition-transform active:scale-95"
    >
      <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M8 2v12M2 8h12" />
      </svg>
    </span>
  )
}

/** Scelta singola a pillole, scorrevole in orizzontale. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  render,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  render?: (v: T) => string
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={cx(
            'shrink-0 rounded-full px-4 py-2.5 text-[16px] font-medium transition-all',
            o === value ? 'bg-text text-ink' : 'bg-surface-2 text-text active:bg-raised',
          )}
        >
          {capFirst(render ? render(o) : o)}
        </button>
      ))}
    </div>
  )
}

/** Scelta multipla a pillole. */
export function MultiChips<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cx(
              'rounded-full px-4 py-2 text-[15px] font-medium transition-all',
              on ? 'bg-gold text-ink' : 'bg-surface-2 text-text',
            )}
          >
            {capFirst(o)}
          </button>
        )
      })}
    </div>
  )
}

/** Controllo segmentato. */
export function Segmented<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-[14px] bg-surface-2 p-[3px]">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={cx('flex-1 rounded-[11px] py-2 text-[15px] font-semibold transition-all', o === value ? 'bg-[#636366] text-text shadow-sm' : 'text-text/80')}
        >
          {capFirst(o)}
        </button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, suffix }: {
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
}) {
  const btn = 'grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-[20px] font-medium active:bg-raised disabled:opacity-30'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        −
      </button>
      <span className="min-w-12 text-center text-[20px] font-semibold tabular-nums">
        {value}
        {suffix && <span className="text-[14px] font-normal text-muted">{suffix}</span>}
      </span>
      <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        +
      </button>
    </div>
  )
}

/** Indicatore a 5 tacche per longevità e proiezione. */
export function Meter({ value, max = 5 }: { value: Level | number; max?: number }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx('h-2 w-5 rounded-full', i < value ? 'bg-gold' : 'bg-surface-2')} />
      ))}
    </div>
  )
}

export function Bar({ value, max, color = 'bg-gold' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Punteggio: numero serif con arco sottile. */
export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid shrink-0 place-items-center text-gold" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.12)" strokeWidth="5" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="currentColor"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className="absolute font-bold tabular-nums text-text" style={{ fontSize: size * 0.32 }}>
        {score}
      </span>
    </div>
  )
}

/** Tessera in vetro con le iniziali nel colore d'accento, stile icona Apple. */
/** Tessera del profumo: foto se presente, altrimenti iniziali. `fill` occupa tutto il contenitore (quadrato). */
export function Bottle({ perfume, size = 64, round, fill }: { perfume: Perfume; size?: number; round?: number; fill?: boolean }) {
  const [broken, setBroken] = useState(false)
  const radius = round ?? size * 0.28
  const box = fill ? '100%' : size
  const dim = perfume.status !== 'posseduto' && 'opacity-50'
  if (perfume.image && !broken) {
    // Foto propria (data URL) a tutto riquadro; immagine del catalogo (di solito su fondo bianco) contenuta su tessera chiara.
    const own = perfume.image.startsWith('data:')
    return (
      <div
        className={cx('shrink-0 overflow-hidden', dim)}
        style={{
          width: box,
          height: box,
          borderRadius: radius,
          background: own ? '#1c1c1e' : 'linear-gradient(160deg, #ffffff, #e9e9ee)',
          boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 10px 24px -12px rgb(0 0 0 / 0.9)',
        }}
      >
        <img
          src={perfume.image}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className={own ? 'h-full w-full object-cover' : 'h-full w-full object-contain'}
          style={own ? undefined : { padding: fill ? '8%' : size * 0.08 }}
        />
      </div>
    )
  }
  const initials = perfume.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿ0-9]/.test(w) && !/^(le|la|l'|de|di|the|by)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return (
    <div
      className={cx('grid shrink-0 place-items-center text-gold', dim)}
      style={{
        width: box,
        height: box,
        borderRadius: radius,
        background: 'radial-gradient(120% 90% at 30% 0%, color-mix(in srgb, var(--color-gold) 28%, transparent), transparent 60%), linear-gradient(150deg, rgb(255 255 255 / 0.14), rgb(255 255 255 / 0.03) 60%), #1c1c1e',
        border: '1px solid rgb(255 255 255 / 0.12)',
        boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.18), 0 8px 18px -10px rgb(0 0 0 / 0.8)',
      }}
    >
      <span className="font-semibold tracking-tight" style={{ fontSize: fill ? 44 : size * 0.34 }}>
        {initials || '•'}
      </span>
    </div>
  )
}

export function StatusBadge({ perfume }: { perfume: Perfume }) {
  if (perfume.status === 'posseduto') return null
  const map = {
    in_arrivo: ['In arrivo', 'bg-sky/20 text-sky'],
    finito: ['Finito', 'bg-surface-2 text-muted'],
    venduto: ['Venduto', 'bg-surface-2 text-muted'],
  } as const
  const [label, cls] = map[perfume.status]
  return <span className={cx('rounded-full px-2.5 py-1 text-[13px] font-semibold', cls)}>{label}</span>
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  className,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold'
  className?: string
  type?: 'button' | 'submit'
}) {
  const styles = {
    primary: 'bg-gold text-ink',
    gold: 'bg-gold text-ink',
    secondary: 'bg-surface-2 text-text',
    danger: 'bg-bad/15 text-bad',
    ghost: 'text-gold',
  }
  return (
    <button
      type={type}
      onClick={onClick}
      className={cx('rounded-2xl px-5 py-3.5 text-[17px] font-semibold transition-transform active:scale-[0.97]', styles[variant], className)}
    >
      {children}
    </button>
  )
}

/** Foglio modale dal basso, stile iOS. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
  if (!open) return null
  // portale su body: le animazioni delle pagine creano contesti di sovrapposizione che lo coprirebbero
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="rise relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-surface px-5 pb-10 pt-2.5">
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-raised" />
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-[22px] font-bold tracking-tight">{title}</h3>
          <button onClick={onClose} aria-label="Chiudi" className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-[14px] font-bold text-muted">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="text-[22px] font-bold tracking-tight">{title}</p>
      <p className="mx-auto mt-2 max-w-xs text-[16px] leading-relaxed text-muted">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

/** Riga di elenco stile Impostazioni iOS. */
export function Row({ label, value, onClick }: { label: string; value?: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('flex min-h-[52px] items-center justify-between gap-4 py-3', onClick && 'cursor-pointer')}>
      <span className="text-[17px]">{label}</span>
      <span className="flex items-center gap-2 text-right text-[17px] text-muted cap-first">
        {value}
        {onClick && <span className="text-[20px] text-faint">›</span>}
      </span>
    </div>
  )
}

export function euro(n: number | null | undefined, digits = 0) {
  if (n == null) return '—'
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: digits, minimumFractionDigits: digits })
}
