// Grafici SVG leggeri, nello stile dell'app: segni sottili, angoli arrotondati, testo sempre nei colori del testo.
import { useState, type ReactNode } from 'react'
import { cx } from './ui'

// ---------- Ciambella ----------

export interface Slice {
  id: string
  label: string
  color: string
  count: number
}

/** Ciambella con legenda. Tocca uno spicchio (o la voce in legenda) per vederne il dettaglio al centro. */
export function Donut({ slices, unit = 'profumi' }: { slices: Slice[]; unit?: string }) {
  const [sel, setSel] = useState<string | null>(null)
  const shown = slices.filter((s) => s.count > 0)
  const total = shown.reduce((s, x) => s + x.count, 0)
  const size = 200
  const stroke = 22
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const gap = shown.length > 1 ? 4 : 0
  let offset = 0
  const active = shown.find((s) => s.id === sel)
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth={stroke} />
          {shown.map((s) => {
            const len = (s.count / total) * c
            const el = (
              <circle
                key={s.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={sel === s.id ? stroke + 6 : stroke}
                strokeDasharray={`${Math.max(0.1, len - gap)} ${c}`}
                strokeDashoffset={-offset}
                opacity={sel && sel !== s.id ? 0.35 : 1}
                className="cursor-pointer transition-all duration-300"
                onClick={() => setSel(sel === s.id ? null : s.id)}
              />
            )
            offset += len
            return el
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[40px] font-bold leading-none tabular-nums">{active ? active.count : total}</p>
            <p className="mt-1 text-[14px] text-muted">{active ? `${active.label} · ${Math.round((active.count / total) * 100)}%` : unit}</p>
          </div>
        </div>
      </div>
      <div className="mt-5 grid w-full grid-cols-2 gap-x-4 gap-y-2.5">
        {shown
          .slice()
          .sort((a, b) => b.count - a.count)
          .map((s) => (
            <button key={s.id} onClick={() => setSel(sel === s.id ? null : s.id)} className={cx('flex items-center gap-2.5 text-left text-[15px]', sel && sel !== s.id && 'opacity-45')}>
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="flex-1 truncate">{s.label}</span>
              <span className="text-muted tabular-nums">{Math.round((s.count / total) * 100)}%</span>
            </button>
          ))}
      </div>
    </div>
  )
}

// ---------- Radar ----------

export function Radar({ axes, size = 260 }: { axes: { id: string; label: string; value: number }[]; size?: number }) {
  const cx0 = size / 2
  const cy0 = size / 2
  const R = size / 2 - 44
  const n = axes.length
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i / n) * 2 * Math.PI
    return [cx0 + Math.cos(a) * R * v, cy0 + Math.sin(a) * R * v] as const
  }
  const ring = (v: number) => axes.map((_, i) => pt(i, v).join(',')).join(' ')
  const shape = axes.map((a, i) => pt(i, Math.max(0.04, a.value / 100)).join(',')).join(' ')
  return (
    <svg width="100%" viewBox={`0 0 ${size} ${size}`} className="mx-auto block max-w-[300px]">
      <defs>
        <radialGradient id="radar-fill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-gold)" stopOpacity="0.15" />
          <stop offset="100%" stopColor="var(--color-gold)" stopOpacity="0.45" />
        </radialGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((v) => (
        <polygon key={v} points={ring(v)} fill="none" stroke="rgb(255 255 255 / 0.10)" strokeWidth="1" />
      ))}
      {axes.map((_, i) => {
        const [x, y] = pt(i, 1)
        return <line key={i} x1={cx0} y1={cy0} x2={x} y2={y} stroke="rgb(255 255 255 / 0.08)" strokeWidth="1" />
      })}
      <polygon points={shape} fill="url(#radar-fill)" stroke="var(--color-gold)" strokeWidth="2" strokeLinejoin="round" className="radar-in" />
      {axes.map((a, i) => {
        const [x, y] = pt(i, Math.max(0.04, a.value / 100))
        return <circle key={a.id} cx={x} cy={y} r="4" fill="var(--color-gold)" stroke="#1c1c1e" strokeWidth="2" />
      })}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1.2)
        return (
          <text key={a.id} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill={a.value >= 60 ? '#fff' : 'rgb(235 235 245 / 0.6)'} fontSize="13" fontWeight={a.value >= 60 ? 600 : 400}>
            {a.label}
          </text>
        )
      })}
    </svg>
  )
}

// ---------- Anelli stagioni ----------

const SEASON_ICON: Record<string, string> = { primavera: '🌸', estate: '☀️', autunno: '🍂', inverno: '❄️' }

export function SeasonRings({ items, total }: { items: { season: string; count: number }[]; total: number }) {
  const size = 72
  const stroke = 8
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map((s) => {
        const pct = total ? s.count / total : 0
        return (
          <div key={s.season} className="flex flex-col items-center">
            <div className="relative" style={{ width: size, height: size }}>
              <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-2)" strokeWidth={stroke} />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke="var(--color-gold)"
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  strokeDasharray={`${pct * c} ${c}`}
                  opacity={pct === 0 ? 0 : 1}
                />
              </svg>
              <span className="absolute inset-0 grid place-items-center text-[22px]">{SEASON_ICON[s.season]}</span>
            </div>
            <p className="mt-2 text-[14px] font-semibold capitalize">{s.season}</p>
            <p className="text-[13px] text-muted tabular-nums">
              {s.count} · {Math.round(pct * 100)}%
            </p>
          </div>
        )
      })}
    </div>
  )
}

// ---------- Barre orizzontali con dettaglio al tocco ----------

export function RankBars({ items, detail }: { items: { label: string; value: number; display?: string; sub?: string[] }[]; detail?: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <div className="space-y-3.5">
      {items.map((i) => (
        <button key={i.label} className="block w-full text-left" onClick={() => setOpen(open === i.label ? null : i.label)}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[15px]">
            <span className="truncate font-medium capitalize">{i.label}</span>
            <span className="shrink-0 text-muted tabular-nums">{i.display ?? i.value}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
          {open === i.label && i.sub && (
            <p className="mt-2 text-[14px] leading-snug text-muted">
              {detail ? `${detail} ` : ''}
              {i.sub.join(', ')}
            </p>
          )}
        </button>
      ))}
    </div>
  )
}

// ---------- Mappa longevità × scia ----------

export function PerformanceMap({ cells }: { cells: { longevity: number; projection: number; perfumes: { id: string; name: string }[] }[] }) {
  const [sel, setSel] = useState<string | null>(null)
  const W = 300
  const H = 230
  const L = 34
  const B = 30
  const step = (W - L - 12) / 5
  const stepY = (H - B - 10) / 5
  const x = (v: number) => L + (v - 0.5) * step
  const y = (v: number) => H - B - (v - 0.5) * stepY
  const max = Math.max(1, ...cells.map((c) => c.perfumes.length))
  const active = cells.find((c) => `${c.longevity}-${c.projection}` === sel)
  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="block">
        {[1, 2, 3, 4, 5].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - 12} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.06)" />
            <line y1={10} y2={H - B} x1={x(v)} x2={x(v)} stroke="rgb(255 255 255 / 0.06)" />
            <text x={x(v)} y={H - B + 18} textAnchor="middle" fontSize="12" fill="rgb(235 235 245 / 0.6)">
              {v}
            </text>
            <text x={L - 12} y={y(v)} textAnchor="middle" dominantBaseline="middle" fontSize="12" fill="rgb(235 235 245 / 0.6)">
              {v}
            </text>
          </g>
        ))}
        <rect x={x(3.5)} y={y(5.5)} width={step * 2} height={stepY * 2} rx="12" fill="var(--color-gold)" opacity="0.07" />
        {cells.map((c) => {
          const k = `${c.longevity}-${c.projection}`
          const rad = 7 + (c.perfumes.length / max) * 11
          return (
            <g key={k} className="cursor-pointer" onClick={() => setSel(sel === k ? null : k)}>
              <circle cx={x(c.longevity)} cy={y(c.projection)} r={22} fill="transparent" />
              <circle
                cx={x(c.longevity)}
                cy={y(c.projection)}
                r={rad}
                fill="var(--color-gold)"
                opacity={sel && sel !== k ? 0.3 : 0.85}
                stroke="#1c1c1e"
                strokeWidth="2"
                className="transition-all"
              />
              {c.perfumes.length > 1 && (
                <text x={x(c.longevity)} y={y(c.projection)} textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="700" fill="#000">
                  {c.perfumes.length}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <div className="mt-1 flex justify-between px-1 text-[13px] text-muted">
        <span>↑ Scia</span>
        <span>Durata →</span>
      </div>
      <p className="mt-3 min-h-[2.6em] text-[15px] leading-snug">
        {active ? (
          <>
            <span className="text-muted">
              Durata {active.longevity} · scia {active.projection}:{' '}
            </span>
            {active.perfumes.map((p) => p.name).join(', ')}
          </>
        ) : (
          <span className="text-muted">Tocca un punto per vedere i profumi. In alto a destra i più potenti: durano tanto e si sentono.</span>
        )}
      </p>
    </div>
  )
}

// ---------- Calendario utilizzi ----------

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

export function UsageHeatmap({ cols }: { cols: { date: string; count: number; future: boolean }[][] }) {
  const [sel, setSel] = useState<{ date: string; count: number } | null>(null)
  const cell = 15
  const gap = 3
  const top = 18
  const W = cols.length * (cell + gap)
  const H = top + 7 * (cell + gap)
  const level = (n: number) => (n === 0 ? 0 : n === 1 ? 0.65 : n === 2 ? 0.85 : 1)
  return (
    <div>
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="block">
        {cols.map((col, w) => {
          const first = col[0].date
          const showMonth = w === 0 || first.slice(5, 7) !== cols[w - 1][0].date.slice(5, 7)
          return (
            <g key={w}>
              {showMonth && (
                <text x={w * (cell + gap)} y={11} fontSize="11" fill="rgb(235 235 245 / 0.6)">
                  {MONTHS[Number(first.slice(5, 7)) - 1]}
                </text>
              )}
              {col.map((d, i) =>
                d.future ? null : (
                  <rect
                    key={d.date}
                    x={w * (cell + gap)}
                    y={top + i * (cell + gap)}
                    width={cell}
                    height={cell}
                    rx="4"
                    fill={d.count ? 'var(--color-gold)' : 'var(--color-surface-2)'}
                    opacity={d.count ? level(d.count) : 1}
                    stroke={sel?.date === d.date ? '#fff' : 'none'}
                    strokeWidth="1.5"
                    onClick={() => setSel(d)}
                  />
                ),
              )}
            </g>
          )
        })}
      </svg>
      <div className="mt-3 flex items-center justify-between text-[13px] text-muted">
        <span>{sel ? `${sel.date.split('-').reverse().join('/')} · ${sel.count === 0 ? 'nessun utilizzo' : sel.count === 1 ? '1 utilizzo' : `${sel.count} utilizzi`}` : 'Ultimi 4 mesi'}</span>
        <span className="flex items-center gap-1">
          meno
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className="inline-block h-3 w-3 rounded-[3px]" style={{ background: n ? 'var(--color-gold)' : 'var(--color-surface-2)', opacity: n ? level(n) : 1 }} />
          ))}
          più
        </span>
      </div>
    </div>
  )
}

// ---------- Tessera numero grande ----------

export function BigStat({ value, label, hint, accent }: { value: ReactNode; label: string; hint?: string; accent?: boolean }) {
  return (
    <div className="card p-4">
      <p className={cx('truncate text-[28px] font-bold leading-tight tracking-tight tabular-nums', accent && 'text-gold')}>{value}</p>
      <p className="mt-0.5 text-[14px] text-muted">{label}</p>
      {hint && <p className="mt-1 truncate text-[13px] text-faint">{hint}</p>}
    </div>
  )
}
