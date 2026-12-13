import type {
  Concentration,
  DayContext,
  Family,
  Perfume,
  Season,
  WearLog,
} from './types'
import { daysBetween } from '../lib/dates'

/**
 * ALGORITMO CONSIGLIO — offline, deterministico e trasparente.
 *
 * Ogni profumo parte da 30 punti. Otto fattori aggiungono o tolgono punti e ognuno
 * lascia una spiegazione leggibile. Il punteggio finale è limitato a 0-100.
 *
 * Fattore         Range indicativo   Cosa guarda
 * meteo           -20 … +32          temperatura vs "peso" del profumo, stagione, umidità, vento
 * occasione       -20 … +19          occasioni previste dal profumo, regole per palestra/ufficio/sera
 * ambiente        -12 … +3           chiuso penalizza proiezione alta e profumi pesanti col caldo
 * outfit          -8  … +10          colori scuri ↔ profumi caldi, chiari ↔ freschi, stile
 * intensità       -8  … +6           proiezione vs intensità desiderata
 * gusto           -8  … +10          voto personale
 * storico         0   … +8           complimenti e durata registrati nel diario per la stessa occasione
 * rotazione       -25 … +8           penalizza usato ieri / di recente, premia i trascurati se adatti
 */

export const FAMILY_WEIGHT: Record<Family, number> = {
  agrumata: -2,
  acquatica: -2,
  fresca: -2,
  aromatica: -0.5,
  floreale: 0,
  'fougère': 0,
  chypre: 0.5,
  legnosa: 0.5,
  cuoio: 1.5,
  speziata: 1.5,
  ambrata: 2,
  gourmand: 2,
}

const RICH_CONCENTRATIONS: Concentration[] = ['Parfum', 'Elixir', 'Extrait']

export type FactorKey =
  | 'meteo'
  | 'occasione'
  | 'ambiente'
  | 'outfit'
  | 'intensita'
  | 'gusto'
  | 'storico'
  | 'rotazione'
  | 'scorta'

export interface Factor {
  key: FactorKey
  label: string
  points: number
  detail: string
}

export interface Recommendation {
  perfume: Perfume
  score: number
  sprays: number
  spraysReason: string
  factors: Factor[]
  motivation: string
}

export interface Excluded {
  perfume: Perfume
  reason: string
}

export interface RecommendationResult {
  top: Recommendation[]
  ranked: Recommendation[]
  excluded: Excluded[]
}

/** "Peso" del profumo da -2 (fresco/leggero) a +2 (caldo/denso). La famiglia principale conta doppio. */
export function heaviness(p: Perfume): number {
  if (p.families.length === 0) return 0
  let sum = 0
  let weights = 0
  p.families.forEach((f, i) => {
    const w = i === 0 ? 2 : 1
    sum += FAMILY_WEIGHT[f] * w
    weights += w
  })
  let h = sum / weights
  if (p.concentration && RICH_CONCENTRATIONS.includes(p.concentration)) h += 0.5
  return clamp(h, -2, 2)
}

/** Peso ideale per la temperatura: 2 a ≤5°C, -2 a ≥28°C, lineare in mezzo. */
export function idealHeaviness(tempC: number): number {
  return clamp(2 - ((tempC - 5) / 23) * 4, -2, 2)
}

/** Stagione "percepita": la temperatura conta più del calendario. */
export function climaticSeason(tempC: number, isoDate: string): Season {
  if (tempC <= 9) return 'inverno'
  if (tempC >= 24) return 'estate'
  const month = Number(isoDate.slice(5, 7))
  if (month >= 3 && month <= 8) return 'primavera'
  return 'autunno'
}

export function eligibility(p: Perfume): string | null {
  if (p.placeholder) return 'Slot da completare'
  if (p.status === 'in_arrivo') return p.statusNote ? `In arrivo · ${p.statusNote}` : 'In arrivo'
  if (p.status === 'finito') return 'Finito'
  if (p.status === 'venduto') return 'Venduto'
  if (p.mlEstimated != null && p.mlEstimated <= 0) return 'Flacone vuoto'
  return null
}

export function recommend(
  perfumes: Perfume[],
  logs: WearLog[],
  ctx: DayContext,
  topN = 3,
): RecommendationResult {
  const excluded: Excluded[] = []
  const ranked: Recommendation[] = []

  for (const p of perfumes) {
    const reason = eligibility(p)
    if (reason) {
      excluded.push({ perfume: p, reason })
      continue
    }
    ranked.push(scorePerfume(p, logs, ctx))
  }

  ranked.sort((a, b) => b.score - a.score || (b.perfume.rating ?? 0) - (a.perfume.rating ?? 0))
  return { top: ranked.slice(0, topN), ranked, excluded }
}

export function scorePerfume(p: Perfume, logs: WearLog[], ctx: DayContext): Recommendation {
  const h = heaviness(p)
  const factors: Factor[] = [
    weatherFactor(p, h, ctx),
    occasionFactor(p, h, ctx),
    settingFactor(p, h, ctx),
    outfitFactor(p, h, ctx),
    intensityFactor(p, ctx),
    tasteFactor(p),
    historyFactor(p, logs, ctx),
  ]
  // La rotazione premia i trascurati solo se sono adatti alla giornata.
  const fitSoFar = factors.slice(0, 4).reduce((s, f) => s + f.points, 0)
  factors.push(rotationFactor(p, logs, ctx, fitSoFar))
  if (p.mlEstimated != null && p.mlEstimated < 5) {
    factors.push({
      key: 'scorta',
      label: 'Scorta',
      points: -5,
      detail: `Restano circa ${round1(p.mlEstimated)} ml: meglio conservarlo.`,
    })
  }

  const raw = 30 + factors.reduce((s, f) => s + f.points, 0)
  const score = Math.round(clamp(raw, 0, 100))
  const { sprays, reason } = computeSprays(p, ctx)
  return {
    perfume: p,
    score,
    sprays,
    spraysReason: reason,
    factors: factors.map((f) => ({ ...f, points: round1(f.points) })),
    motivation: buildMotivation(p, h, ctx, sprays, factors),
  }
}

function weatherFactor(p: Perfume, h: number, ctx: DayContext): Factor {
  const { tempC, humidity, windKmh } = ctx.weather
  const ideal = idealHeaviness(tempC)
  const diff = Math.abs(h - ideal)
  let points = 25 - 10 * diff
  const parts: string[] = []

  if (diff <= 0.75) parts.push(`${fmtTemp(tempC)}: peso perfetto per questa temperatura`)
  else if (diff <= 1.5) parts.push(`${fmtTemp(tempC)}: abbastanza adatto`)
  else if (h > ideal) parts.push(`${fmtTemp(tempC)}: troppo denso per il caldo di oggi`)
  else parts.push(`${fmtTemp(tempC)}: troppo leggero per il freddo di oggi`)

  const season = climaticSeason(tempC, ctx.date)
  if (p.seasons.includes(season)) {
    points += 5
    parts.push(`stagione giusta (${season})`)
  } else if (p.seasons.length > 0) {
    points -= 3
    parts.push(`fuori stagione (${season})`)
  }

  if (humidity >= 75 && tempC >= 20 && h > 0) {
    points -= 5
    parts.push(`umidità ${humidity}%: rischio effetto pesante`)
  }

  if (windKmh >= 25 && ctx.setting !== 'chiuso') {
    if (p.projection <= 2) {
      points -= 3
      parts.push(`vento ${windKmh} km/h: si disperde`)
    } else if (p.projection >= 4) {
      points += 2
      parts.push(`vento ${windKmh} km/h: regge bene`)
    }
  }

  return { key: 'meteo', label: 'Meteo', points, detail: cap(parts.join(', ')) + '.' }
}

function occasionFactor(p: Perfume, h: number, ctx: DayContext): Factor {
  const occ = ctx.occasion
  let points = 0
  const parts: string[] = []
  if (p.occasions.includes(occ)) {
    points += 15
    parts.push(`pensato per ${occ}`)
  } else {
    points -= 5
    parts.push(`non è tra le tue occasioni per ${occ}`)
  }

  if (occ === 'palestra') {
    if (h > 0.5) {
      points -= 15
      parts.push('troppo denso per la palestra')
    }
    if (p.projection >= 4) {
      points -= 5
      parts.push('proiezione eccessiva in palestra')
    }
  }
  if ((occ === 'lavoro' || occ === 'università') && p.projection >= 5) {
    points -= 6
    parts.push('proiezione molto alta per stare vicino ad altre persone')
  }
  if ((occ === 'sera' || occ === 'appuntamento') && p.longevity >= 4) {
    points += 4
    parts.push('dura tutta la serata')
  }
  if (occ === 'viaggio' && p.longevity >= 4) {
    points += 2
    parts.push('regge le ore di viaggio')
  }

  return { key: 'occasione', label: 'Occasione', points, detail: cap(parts.join(', ')) + '.' }
}

function settingFactor(p: Perfume, h: number, ctx: DayContext): Factor {
  let points = 0
  const parts: string[] = []
  if (ctx.setting === 'chiuso') {
    if (p.projection >= 5) {
      points -= 8
      parts.push('al chiuso rischia di saturare la stanza')
    } else if (p.projection === 4) {
      points -= 3
      parts.push('al chiuso va dosato')
    } else {
      parts.push('discreto al chiuso')
    }
    if (h > 1 && ctx.weather.tempC > 18) {
      points -= 4
      parts.push('caldo + chiuso appesantisce le note dense')
    }
  } else if (ctx.setting === 'aperto') {
    if (p.projection <= 2) {
      points -= 3
      parts.push("all'aperto si perde")
    } else if (p.projection >= 4) {
      points += 3
      parts.push("all'aperto si fa sentire il giusto")
    } else {
      parts.push("adatto all'aperto")
    }
  } else {
    parts.push('ambiente misto: neutro')
  }
  return { key: 'ambiente', label: 'Ambiente', points, detail: cap(parts.join(', ')) + '.' }
}

function outfitFactor(p: Perfume, h: number, ctx: DayContext): Factor {
  const { colors, style } = ctx.outfit
  let points = 0
  const parts: string[] = []
  const has = (...f: Family[]) => p.families.some((x) => f.includes(x))

  if (colors === 'scuri') {
    if (h >= 0.5) {
      points += 6
      parts.push('note calde con colori scuri')
    } else if (h <= -1) {
      points -= 3
      parts.push('molto fresco per un outfit scuro')
    }
  } else if (colors === 'chiari') {
    if (h <= 0) {
      points += 6
      parts.push('freschezza con colori chiari')
    } else if (h >= 1.5) {
      points -= 3
      parts.push('denso per un outfit chiaro')
    }
  } else if (colors === 'colorati') {
    if (has('agrumata', 'floreale', 'fresca', 'acquatica')) {
      points += 5
      parts.push('vivace come i colori')
    }
  } else {
    points += 1
    parts.push('colori neutri: va con tutto')
  }

  if (style === 'elegante') {
    if (has('legnosa', 'ambrata', 'cuoio', 'chypre') || (p.concentration != null && RICH_CONCENTRATIONS.includes(p.concentration))) {
      points += 4
      parts.push('carattere elegante')
    }
  } else if (style === 'sportivo') {
    if (has('fresca', 'agrumata', 'acquatica')) {
      points += 4
      parts.push('sportivo e fresco')
    } else if (h > 1) {
      points -= 5
      parts.push('troppo formale per uno stile sportivo')
    }
  } else if (style === 'smart') {
    if (has('aromatica', 'fougère', 'legnosa')) {
      points += 3
      parts.push('pulito e curato')
    }
  }

  return {
    key: 'outfit',
    label: 'Outfit',
    points,
    detail: parts.length ? cap(parts.join(', ')) + '.' : 'Nessun abbinamento particolare.',
  }
}

const INTENSITY_TARGET = { leggera: 2, media: 3, decisa: 4.5 } as const

function intensityFactor(p: Perfume, ctx: DayContext): Factor {
  const target = INTENSITY_TARGET[ctx.intensity]
  const points = clamp(6 - 4 * Math.abs(p.projection - target), -8, 6)
  const detail =
    points >= 2
      ? `Proiezione ${p.projection}/5 in linea con un'intensità ${ctx.intensity}.`
      : p.projection > target
        ? `Proiezione ${p.projection}/5: più forte dell'intensità ${ctx.intensity} che vuoi.`
        : `Proiezione ${p.projection}/5: più tenue dell'intensità ${ctx.intensity} che vuoi.`
  return { key: 'intensita', label: 'Intensità', points, detail }
}

function tasteFactor(p: Perfume): Factor {
  return {
    key: 'gusto',
    label: 'Gusto',
    points: p.rating == null ? 0 : (p.rating - 5) * 2,
    detail: p.rating == null ? 'Non ancora votato.' : `Il tuo voto: ${p.rating}/10.`,
  }
}

function historyFactor(p: Perfume, logs: WearLog[], ctx: DayContext): Factor {
  const same = logs.filter((l) => l.perfumeId === p.id && l.occasion === ctx.occasion)
  if (same.length === 0) {
    return { key: 'storico', label: 'Storico', points: 0, detail: `Nessun utilizzo registrato per ${ctx.occasion}.` }
  }
  const avgCompl = same.reduce((s, l) => s + l.compliments, 0) / same.length
  const withDur = same.filter((l) => l.durationHours != null)
  const avgDur = withDur.length ? withDur.reduce((s, l) => s + (l.durationHours ?? 0), 0) / withDur.length : null
  let points = Math.min(6, avgCompl * 3)
  const parts = [`${same.length} volte per ${ctx.occasion}, ${round1(avgCompl)} complimenti di media`]
  if (avgDur != null && avgDur >= 8) {
    points += 2
    parts.push(`dura ~${round1(avgDur)} h`)
  }
  return { key: 'storico', label: 'Storico', points, detail: cap(parts.join(', ')) + '.' }
}

function rotationFactor(p: Perfume, logs: WearLog[], ctx: DayContext, fit: number): Factor {
  const mine = logs.filter((l) => l.perfumeId === p.id && l.date <= ctx.date)
  if (mine.length === 0) {
    const points = fit >= 15 ? 6 : 0
    return {
      key: 'rotazione',
      label: 'Rotazione',
      points,
      detail: points ? 'Mai indossato nel diario e adatto a oggi: è il momento di provarlo.' : 'Mai indossato nel diario.',
    }
  }
  const last = mine.reduce((a, b) => (a.date > b.date ? a : b)).date
  const days = daysBetween(last, ctx.date)
  if (days <= 1) {
    return {
      key: 'rotazione',
      label: 'Rotazione',
      points: -25,
      detail: days === 0 ? 'Già indossato oggi.' : 'Usato ieri: meglio variare.',
    }
  }
  if (days === 2) return { key: 'rotazione', label: 'Rotazione', points: -10, detail: 'Usato due giorni fa.' }
  if (days === 3) return { key: 'rotazione', label: 'Rotazione', points: -4, detail: 'Usato tre giorni fa.' }
  if (days >= 14 && fit >= 15) {
    return {
      key: 'rotazione',
      label: 'Rotazione',
      points: 8,
      detail: `Trascurato da ${days} giorni ma perfetto per oggi.`,
    }
  }
  return { key: 'rotazione', label: 'Rotazione', points: 0, detail: `Ultimo utilizzo ${days} giorni fa.` }
}

/** Spruzzi consigliati, da 1 a 6. */
export function computeSprays(p: Perfume, ctx: DayContext): { sprays: number; reason: string } {
  let s = 3
  const why: string[] = []
  s += (3 - p.projection) * 0.5
  if (p.projection >= 4) why.push('proiezione alta')
  if (p.projection <= 2) why.push('proiezione bassa')
  if (p.concentration && RICH_CONCENTRATIONS.includes(p.concentration)) {
    s -= 0.5
    why.push('concentrazione ricca')
  }
  const t = ctx.weather.tempC
  if (t <= 8) {
    s += 0.5
    why.push('il freddo smorza la diffusione')
  } else if (t >= 25) {
    s -= 1
    why.push('il caldo amplifica')
  }
  if (ctx.setting === 'chiuso') {
    s -= 0.5
    why.push('ambiente chiuso')
  } else if (ctx.setting === 'aperto') {
    s += 0.5
    why.push("all'aperto")
  }
  if (ctx.intensity === 'leggera') s -= 1
  if (ctx.intensity === 'decisa') s += 1
  if (ctx.intensity !== 'media') why.push(`intensità ${ctx.intensity}`)
  if (ctx.occasion === 'palestra') {
    s -= 1
    why.push('palestra')
  }
  if (ctx.occasion === 'sera' || ctx.occasion === 'appuntamento') s += 0.5

  const sprays = Math.round(clamp(s, 1, 6))
  return { sprays, reason: why.length ? cap(why.join(', ')) + '.' : 'Dose standard.' }
}

function buildMotivation(p: Perfume, h: number, ctx: DayContext, sprays: number, factors: Factor[]): string {
  const opener = p.character ? cap(p.character) : `${p.brand} ${p.name}`
  const t = ctx.weather.tempC
  const bits: string[] = []

  const meteo = factors.find((f) => f.key === 'meteo')!
  if (meteo.points >= 15) {
    if (h >= 1) bits.push(`con ${fmtTemp(t)} le note calde rendono al meglio`)
    else if (h <= -1) bits.push(`con ${fmtTemp(t)} la freschezza è la scelta giusta`)
    else bits.push(`equilibrato per ${fmtTemp(t)}`)
  }

  const indoorCaution = ctx.setting === 'chiuso' && (p.projection >= 4 || h >= 1)
  const sprayWord = sprays === 1 ? '1 spruzzo' : `${sprays} spruzzi`
  if (indoorCaution) bits.push(`${sprayWord}, senza diventare pesante in ambiente chiuso`)
  else bits.push(`${sprayWord} bastano per ${ctx.occasion}`)

  const rot = factors.find((f) => f.key === 'rotazione')!
  if (rot.points > 0 && rot.detail.startsWith('Trascurato')) bits.push(rot.detail.replace(/\.$/, '').toLowerCase())

  return `${opener}. ${cap(bits.join('; '))}.`
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
function round1(n: number) {
  return Math.round(n * 10) / 10
}
function cap(s: string) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}
function fmtTemp(t: number) {
  return `${Math.round(t)}°C`
}
