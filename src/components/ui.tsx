import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import type { Level, Perfume } from '../domain/types'
import { useBackHandler } from '../lib/back'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function capFirst(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

export function euro(n: number | null | undefined, digits = 0) {
  if (n == null) return '—'
  return n.toLocaleString('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits })
}

// ---------- struttura ----------

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx('card p-5', onClick && 'cursor-pointer transition-transform active:scale-[0.985]', className)}>
      {children}
    </div>
  )
}

/** Titolo grande in stile iOS. */
export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-1 pb-5 pt-2">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow cap-first">{eyebrow}</p>}
        <h1 className="display text-[34px]">{title}</h1>
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-9 flex items-baseline justify-between px-1">
      <h2 className="text-[22px] font-bold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <p className="mb-2 px-1 text-[15px] font-medium text-muted">{children}</p>
}

export function BackButton({ to, label = 'Indietro' }: { to?: string; label?: string }) {
  const nav = useNavigate()
  return (
    <button onClick={() => (to ? nav(to) : window.history.length > 1 ? nav(-1) : nav('/'))} className="flex items-center gap-1 py-2 pr-3 text-[17px] text-gold">
      <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 2 2 10l8 8" />
      </svg>
      {label}
    </button>
  )
}

export function IconButton({ onClick, label, children, className }: { onClick?: () => void; label: string; children: ReactNode; className?: string }) {
  return (
    <button onClick={onClick} aria-label={label} className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface text-gold transition-transform active:scale-95', className)}>
      {children}
    </button>
  )
}

export function PlusButton({ onClick, label }: { onClick?: () => void; label: string }) {
  return (
    <IconButton onClick={onClick} label={label} className="bg-gold text-black">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <path d="M10 3v14M3 10h14" />
      </svg>
    </IconButton>
  )
}

// ---------- controlli ----------

export function Chips<T extends string>({
  options,
  value,
  onChange,
  render,
}: {
  options: readonly T[]
  value: T
  onChange: (v: T) => void
  render?: (v: T) => ReactNode
}) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={cx(
            'shrink-0 rounded-full px-4 py-2.5 text-[16px] font-medium transition-colors',
            o === value ? 'bg-text text-black' : 'bg-surface text-text',
          )}
        >
          {render ? render(o) : capFirst(o)}
        </button>
      ))}
    </div>
  )
}

export function MultiChips<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button
            key={o}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cx('rounded-full px-4 py-2 text-[15px] font-medium', on ? 'bg-gold text-black' : 'bg-surface-2 text-text')}
          >
            {capFirst(o)}
          </button>
        )
      })}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange, render }: { options: readonly T[]; value: T; onChange: (v: T) => void; render?: (v: T) => ReactNode }) {
  return (
    <div className="flex rounded-[14px] bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={cx('flex-1 rounded-[11px] py-2 text-[15px] font-semibold transition-colors', o === value ? 'bg-raised text-text shadow' : 'text-muted')}
        >
          {render ? render(o) : capFirst(o)}
        </button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <div className="flex items-center gap-3">
      <button onClick={() => onChange(Math.max(min, value - step))} className="grid h-11 w-11 place-items-center rounded-full bg-surface-2 text-[22px] font-semibold text-gold">
        −
      </button>
      <span className="min-w-[3.5rem] text-center text-[22px] font-bold tabular-nums">
        {value}
        {suffix}
      </span>
      <button onClick={() => onChange(Math.min(max, value + step))} className="grid h-11 w-11 place-items-center rounded-full bg-surface-2 text-[22px] font-semibold text-gold">
        +
      </button>
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  className,
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  className?: string
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'rounded-full px-5 py-3.5 text-[17px] font-semibold transition-transform active:scale-[0.97] disabled:opacity-40',
        variant === 'primary' && 'bg-gold text-black',
        variant === 'secondary' && 'bg-surface-2 text-text',
        variant === 'ghost' && 'text-gold',
        variant === 'danger' && 'bg-bad/15 text-bad',
        className,
      )}
    >
      {children}
    </button>
  )
}

// ---------- indicatori ----------

/** Barra 0-1 sottile con etichetta a destra. */
export function Meter({ label, value, text }: { label: string; value: number | undefined; text?: string }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[15px]">
        <span>{label}</span>
        <span className="text-muted">{text}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-gold transition-all duration-700" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
      </div>
    </div>
  )
}

export function Bar({ value, max, color = 'bg-gold' }: { value: number; max: number; color?: string }) {
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
      <div className={cx('h-full rounded-full', color)} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  )
}

export function Dots({ value, max = 5 }: { value: Level | number; max?: number }) {
  return (
    <span className="inline-flex gap-1">
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cx('h-2 w-2 rounded-full', i < value ? 'bg-gold' : 'bg-surface-2')} />
      ))}
    </span>
  )
}

export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, score))
  return (
    <div className="relative shrink-0 text-gold" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[15px] font-bold text-text tabular-nums">{Math.round(v)}</span>
    </div>
  )
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'bad' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-semibold',
        tone === 'neutral' && 'bg-surface-2 text-text',
        tone === 'accent' && 'bg-gold/15 text-gold',
        tone === 'good' && 'bg-good/15 text-good',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'bad' && 'bg-bad/15 text-bad',
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ perfume }: { perfume: Perfume }) {
  if (perfume.status === 'posseduto') return null
  const map = { in_arrivo: 'In arrivo', finito: 'Finito', venduto: 'Venduto' } as const
  return <Pill tone={perfume.status === 'in_arrivo' ? 'accent' : 'neutral'}>{map[perfume.status]}</Pill>
}

// ---------- immagine del profumo ----------

/** Colore del liquido in base all'accordo principale (per i flaconi disegnati). */
const ACCORD_HUE: [RegExp, string][] = [
  [/vanilla|sweet|caramel|honey|tonka/i, '#d9a95b'],
  [/warm.?spicy|cinnamon|spicy/i, '#c0653f'],
  [/amber|balsamic/i, '#c88a3c'],
  [/tobacco|leather|coffee|oud|smoky/i, '#8a5a3c'],
  [/citrus/i, '#e2c64a'],
  [/aquatic|marine|ozonic/i, '#4f97d6'],
  [/fresh/i, '#7cc7dc'],
  [/aromatic|lavender|herbal/i, '#8f86d8'],
  [/iris|violet|powdery/i, '#b39bd8'],
  [/rose|floral|tuberose|white/i, '#e08fb0'],
  [/fruity|cherry/i, '#df6a7f'],
  [/green/i, '#6fb46c'],
  [/woody|earthy|mossy|patchouli/i, '#9a7652'],
]

export function hueFor(perfume: { catalog?: Perfume['catalog']; families: Perfume['families'] }): string {
  const acc = perfume.catalog?.profile.accords ?? []
  const main = [...acc].sort((a, b) => b.pct - a.pct)[0]?.name ?? perfume.families[0] ?? ''
  for (const [re, c] of ACCORD_HUE) if (re.test(main)) return c
  return '#8ec5ff'
}

/** Foto del flacone se c'è, altrimenti un flacone disegnato del colore del profumo. */
export function PerfumeArt({
  name,
  brand,
  image,
  hue,
  size,
  radius = 24,
  dim,
  own: ownProp,
}: {
  name: string
  brand: string
  image?: string
  hue: string
  /** Lato in px; senza size riempie il contenitore (quadrato). */
  size?: number
  radius?: number
  dim?: boolean
  /** true = foto scattata da te (riempie il riquadro); false = foto prodotto su fondo chiaro. */
  own?: boolean
}) {
  const [broken, setBroken] = useState(false)
  const box = size ?? '100%'
  const own = ownProp ?? false
  const style = { width: box, height: box, borderRadius: radius }
  if (image && !broken)
    return (
      <div
        className={cx('relative shrink-0 overflow-hidden', dim && 'opacity-50')}
        style={{
          ...style,
          background: own ? '#1c1c1e' : `radial-gradient(90% 70% at 50% 35%, #ffffff, #eceef2 70%, #dfe2e8)`,
          boxShadow: 'inset 0 0 0 1px rgb(255 255 255 / 0.08)',
        }}
      >
        <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={own ? 'h-full w-full object-cover' : 'h-full w-full object-contain p-[9%] mix-blend-multiply'} />
      </div>
    )
  const initial = (brand || name).trim()[0]?.toUpperCase() ?? '•'
  const id = `g${hue.slice(1)}`
  return (
    <div className={cx('relative shrink-0 overflow-hidden', dim && 'opacity-50')} style={{ ...style, background: `radial-gradient(80% 70% at 50% 30%, ${hue}55, transparent 70%), #17171a` }}>
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <linearGradient id={`${id}l`} x1="0" x2="1">
            <stop offset="0" stopColor={hue} stopOpacity="0.75" />
            <stop offset="0.45" stopColor={hue} />
            <stop offset="1" stopColor={hue} stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <ellipse cx="50" cy="88" rx="24" ry="3.5" fill="#000" opacity="0.45" />
        <rect x="42" y="14" width="16" height="13" rx="3" fill="#0e0e10" stroke="#ffffff22" />
        <rect x="45" y="25" width="10" height="6" rx="1.5" fill="#2a2a2e" />
        <rect x="29" y="30" width="42" height="56" rx="11" fill={`url(#${id}g)`} stroke="#ffffff40" strokeWidth="0.8" />
        <rect x="32" y="40" width="36" height="43" rx="8.5" fill={`url(#${id}l)`} />
        <rect x="34" y="34" width="4" height="46" rx="2" fill="#fff" opacity="0.28" />
        <text x="50" y="66" textAnchor="middle" fontSize="15" fontWeight="700" fill="#000" opacity="0.55" fontFamily="Inter, sans-serif">
          {initial}
        </text>
      </svg>
    </div>
  )
}

/** Scorciatoia per un profumo della collezione. */
export function Bottle({ perfume, size, radius }: { perfume: Perfume; size?: number; radius?: number }) {
  return (
    <PerfumeArt
      name={perfume.name}
      brand={perfume.brand}
      image={perfume.image}
      own={perfume.imageSource === 'mia' || (!perfume.imageSource && !!perfume.image?.startsWith('data:'))}
      hue={hueFor(perfume)}
      size={size}
      radius={radius ?? (size ? Math.round(size * 0.26) : 24)}
      dim={perfume.status === 'finito' || perfume.status === 'venduto'}
    />
  )
}

// ---------- pannelli ----------

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const close = useCallback(() => onClose(), [onClose])
  useBackHandler(open, close)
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
      <div className="fade-in absolute inset-0 bg-black/65" onClick={onClose} />
      <div className="sheet-in relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] bg-[#141416] px-5 pb-[calc(2.5rem+var(--safe-area-inset-bottom,0px))] pt-2.5">
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-raised" />
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-[22px] font-bold tracking-tight">{title}</h3>
          <button onClick={onClose} aria-label="Chiudi" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-2 text-[15px] font-bold text-muted">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Empty({ title, text, action, icon }: { title: string; text: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-4 text-[44px]">{icon}</div>}
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="mt-2 max-w-xs text-[16px] leading-relaxed text-muted">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

/** Riga di elenco stile Impostazioni iOS. */
export function Row({ label, value, onClick, icon, danger }: { label: ReactNode; value?: ReactNode; onClick?: () => void; icon?: ReactNode; danger?: boolean }) {
  return (
    <div onClick={onClick} className={cx('flex min-h-[52px] items-center gap-3 py-3 text-[17px]', onClick && 'cursor-pointer active:opacity-60')}>
      {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-surface-2 text-[17px]">{icon}</span>}
      <span className={cx('flex-1', danger && 'text-bad')}>{label}</span>
      {value != null && <span className="text-muted">{value}</span>}
      {onClick && <span className="text-[20px] text-faint">›</span>}
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-5 w-5 animate-spin rounded-full border-[2.5px] border-gold/25 border-t-gold', className)} />
}
