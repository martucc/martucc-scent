import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Family, Level, Perfume } from '../domain/types'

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
    <header className="flex items-end justify-between gap-4 px-1 pb-6 pt-4">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="display text-[44px]">{title}</h1>
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-9 flex items-baseline justify-between px-1">
      <h2 className="eyebrow">{children}</h2>
      {right}
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2.5 text-[12px] font-medium tracking-wide text-muted">{children}</p>
}

/** Pulsante circolare con icona "+". */
export function PlusButton({ onClick, label }: { onClick?: () => void; label: string }) {
  return (
    <span
      role="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full border border-line-strong text-gold transition-colors active:bg-surface-2"
    >
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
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
            'shrink-0 rounded-full border px-4 py-2 text-[14px] transition-all',
            o === value ? 'border-gold/70 bg-gold/10 text-gold-soft' : 'border-line text-text/70 active:bg-surface-2',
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
              'rounded-full border px-3.5 py-1.5 text-[13.5px] transition-all',
              on ? 'border-gold/70 bg-gold/10 text-gold-soft' : 'border-line text-text/65',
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
    <div className="flex rounded-full border border-line p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={cx('flex-1 rounded-full py-2 text-[13.5px] transition-all', o === value ? 'bg-text font-medium text-ink' : 'text-text/60')}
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
  const btn = 'grid h-9 w-9 place-items-center rounded-full border border-line text-[18px] text-text/80 active:bg-surface-2 disabled:opacity-25'
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        −
      </button>
      <span className="display min-w-12 text-center text-[26px] tabular-nums">
        {value}
        {suffix && <span className="font-sans text-[12px] text-muted">{suffix}</span>}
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
        <span key={i} className={cx('h-[3px] w-5 rounded-full', i < value ? 'bg-gold' : 'bg-faint/70')} />
      ))}
    </div>
  )
}

export function Bar({ value, max, color = 'bg-gold' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0
  return (
    <div className="h-[3px] w-full overflow-hidden rounded-full bg-faint/50">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Punteggio: numero serif con arco sottile. */
export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = (size - 3) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(242 237 228 / 0.1)" strokeWidth="1.5" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#c8a97e"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className="display absolute tabular-nums" style={{ fontSize: size * 0.4 }}>
        {score}
      </span>
    </div>
  )
}

/** Tinte desaturate per famiglia: solo un accenno di colore sul vetro scuro. */
export const FAMILY_HUE: Record<Family, string> = {
  agrumata: '#d8c27a',
  acquatica: '#8fb2c4',
  fresca: '#9ec2a6',
  aromatica: '#a8b98f',
  floreale: '#d3a6b4',
  'fougère': '#a9b39a',
  legnosa: '#b8977a',
  ambrata: '#d0a26a',
  speziata: '#c98a6a',
  gourmand: '#c9a083',
  cuoio: '#9a7a62',
  chypre: '#b3ad86',
}

/** Flacone stilizzato: vetro scuro, tappo champagne, iniziale serif, accento colore della famiglia. */
export function Bottle({ perfume, size = 64 }: { perfume: Perfume; size?: number }) {
  const hue = FAMILY_HUE[perfume.families[0] ?? 'legnosa']
  const initial = (perfume.name.match(/[A-Za-zÀ-ÿ0-9]/)?.[0] ?? '·').toUpperCase()
  const w = size
  const h = size * 1.3
  return (
    <div className={cx('relative shrink-0', perfume.status !== 'posseduto' && 'opacity-45')} style={{ width: w, height: h }}>
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 rounded-t-[3px]"
        style={{ width: w * 0.34, height: h * 0.16, background: 'linear-gradient(180deg,#e3cfa9,#8c7250)' }}
      />
      <div className="absolute left-1/2 -translate-x-1/2 bg-[#2a2620]" style={{ top: h * 0.16, width: w * 0.2, height: h * 0.05 }} />
      <div
        className="absolute inset-x-0 bottom-0 grid place-items-center overflow-hidden"
        style={{
          top: h * 0.21,
          borderRadius: w * 0.16,
          background: `linear-gradient(160deg, ${hue}33 0%, #1d1a16 45%, #121010 100%)`,
          border: '1px solid rgb(242 237 228 / 0.12)',
          boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.08), 0 14px 28px -16px ${hue}88`,
        }}
      >
        <span className="display text-text/85" style={{ fontSize: w * 0.46 }}>
          {initial}
        </span>
        <span className="absolute bottom-[14%] h-px w-1/2" style={{ background: hue, opacity: 0.6 }} />
      </div>
    </div>
  )
}

export function StatusBadge({ perfume }: { perfume: Perfume }) {
  if (perfume.status === 'posseduto') return null
  const map = {
    in_arrivo: ['In arrivo', 'border-sky/40 text-sky'],
    finito: ['Finito', 'border-line text-muted'],
    venduto: ['Venduto', 'border-line text-muted'],
  } as const
  const [label, cls] = map[perfume.status]
  return <span className={cx('rounded-full border px-2.5 py-0.5 text-[11px] tracking-wide', cls)}>{label}</span>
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
    primary: 'bg-text text-ink',
    gold: 'bg-gold text-ink',
    secondary: 'border border-line-strong text-text',
    danger: 'border border-bad/40 text-bad',
    ghost: 'text-gold',
  }
  return (
    <button
      type={type}
      onClick={onClick}
      className={cx('rounded-full px-5 py-3 text-[15px] font-medium tracking-wide transition-transform active:scale-[0.97]', styles[variant], className)}
    >
      {children}
    </button>
  )
}

/** Foglio modale dal basso. */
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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="rise relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[1.75rem] border-t border-line-strong bg-surface px-6 pb-10 pt-3">
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-faint" />
        <div className="mb-6 flex items-center justify-between">
          <h3 className="display text-[28px]">{title}</h3>
          <button onClick={onClose} aria-label="Chiudi" className="grid h-8 w-8 place-items-center rounded-full border border-line text-[13px] text-muted">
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
      <p className="display text-[26px]">{title}</p>
      <p className="mx-auto mt-2 max-w-xs text-[14px] leading-relaxed text-muted">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function euro(n: number | null | undefined, digits = 0) {
  if (n == null) return '—'
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: digits, minimumFractionDigits: digits })
}
