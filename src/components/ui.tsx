import { useEffect, type ReactNode } from 'react'
import type { Family, Level, Perfume } from '../domain/types'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function capFirst(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cx('glass rounded-[var(--radius-card)] p-5', onClick && 'cursor-pointer active:scale-[0.985] transition-transform', className)}
    >
      {children}
    </div>
  )
}

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-4 px-1 pb-5 pt-2">
      <div>
        {eyebrow && <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">{eyebrow}</p>}
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-7 flex items-baseline justify-between px-1">
      <h2 className="text-[20px] font-semibold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-[13px] font-medium text-muted">{children}</p>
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
            'shrink-0 rounded-full px-4 py-2 text-[15px] font-medium transition-all',
            o === value ? 'bg-text text-ink' : 'bg-surface-2 text-text/80 active:bg-faint',
          )}
        >
          {capFirst(render ? render(o) : o)}
        </button>
      ))}
    </div>
  )
}

/** Scelta multipla a pillole. */
export function MultiChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[]
  value: T[]
  onChange: (v: T[]) => void
}) {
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
              'rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-all',
              on ? 'bg-gold text-ink' : 'bg-surface-2 text-text/75',
            )}
          >
            {capFirst(o)}
          </button>
        )
      })}
    </div>
  )
}

/** Controllo segmentato stile iOS. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-[0.9rem] bg-[rgb(118_118_128/0.24)] p-[3px]">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={cx(
            'flex-1 rounded-[0.7rem] py-[7px] text-[14px] font-semibold transition-all',
            o === value ? 'bg-[#636366] text-text shadow-md' : 'text-text/70',
          )}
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
  const btn = 'grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-xl font-medium active:bg-faint disabled:opacity-30'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        −
      </button>
      <span className="min-w-12 text-center text-[17px] font-semibold tabular-nums">
        {value}
        {suffix}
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
    <div className="flex gap-1">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx('h-1.5 w-5 rounded-full', i < value ? 'bg-gold' : 'bg-faint/60')} />
      ))}
    </div>
  )
}

export function Bar({ value, max, color = 'bg-gold' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-faint/40">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.1)" strokeWidth="4" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="url(#ring)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3e2bd" />
            <stop offset="1" stopColor="#a8875a" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-[15px] font-bold tabular-nums">{score}</span>
    </div>
  )
}

export const FAMILY_HUE: Record<Family, [string, string]> = {
  agrumata: ['#ffe27a', '#f5a524'],
  acquatica: ['#a7e8ff', '#3a9bdc'],
  fresca: ['#c9f7d9', '#4cc38a'],
  aromatica: ['#d5e8c4', '#6f9a5a'],
  floreale: ['#ffd1e1', '#d96a98'],
  'fougère': ['#d9e3d0', '#7e8f73'],
  legnosa: ['#e6c9a8', '#8a5a3b'],
  ambrata: ['#f3d49b', '#b06a2c'],
  speziata: ['#ffb38a', '#b3412b'],
  gourmand: ['#f5d6b8', '#9b5a33'],
  cuoio: ['#c9a88a', '#4a3121'],
  chypre: ['#d7d1a8', '#6e6a3b'],
}

/** "Flacone" astratto colorato in base alla famiglia principale. */
export function Bottle({ perfume, size = 64 }: { perfume: Perfume; size?: number }) {
  const [a, b] = FAMILY_HUE[perfume.families[0] ?? 'fresca']
  const initials = perfume.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return (
    <div className="relative" style={{ width: size, height: size * 1.2 }}>
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 rounded-[4px] bg-gold-deep/80"
        style={{ width: size * 0.3, height: size * 0.16 }}
      />
      <div
        className={cx('absolute inset-x-0 bottom-0 grid place-items-center rounded-[30%] shadow-lg', perfume.status !== 'posseduto' && 'opacity-50')}
        style={{
          top: size * 0.2,
          background: `linear-gradient(145deg, ${a}, ${b})`,
          boxShadow: `0 10px 30px -10px ${b}`,
        }}
      >
        <span className="font-semibold tracking-tight text-black/55" style={{ fontSize: size * 0.26 }}>
          {initials}
        </span>
      </div>
    </div>
  )
}

export function StatusBadge({ perfume }: { perfume: Perfume }) {
  if (perfume.status === 'posseduto') return null
  const map = {
    in_arrivo: ['In arrivo', 'bg-sky/15 text-sky'],
    finito: ['Finito', 'bg-faint/50 text-muted'],
    venduto: ['Venduto', 'bg-faint/50 text-muted'],
  } as const
  const [label, cls] = map[perfume.status]
  return <span className={cx('rounded-full px-2.5 py-1 text-[12px] font-semibold', cls)}>{label}</span>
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
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  className?: string
  type?: 'button' | 'submit'
}) {
  const styles = {
    primary: 'bg-text text-ink',
    secondary: 'bg-surface-2 text-text',
    danger: 'bg-bad/15 text-bad',
    ghost: 'text-gold',
  }
  return (
    <button
      type={type}
      onClick={onClick}
      className={cx('rounded-full px-5 py-3 text-[16px] font-semibold transition-transform active:scale-[0.97]', styles[variant], className)}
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
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="rise relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border-t border-line bg-[#1c1c1e] px-5 pb-10 pt-3">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-faint" />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[20px] font-semibold">{title}</h3>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-muted">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <Card className="py-10 text-center">
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-[15px] text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </Card>
  )
}

export function euro(n: number | null | undefined, digits = 0) {
  if (n == null) return '—'
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: digits, minimumFractionDigits: digits })
}
