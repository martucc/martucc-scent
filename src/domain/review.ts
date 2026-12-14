// Voto onesto alla collezione: numeri veri dalle schede del catalogo, niente complimenti di cortesia.
//
// Sei criteri, ognuno 0-10, poi una media pesata:
//  varietà (anime diverse), stagioni (opzioni per ogni stagione), occasioni (giorno, sera, caldo),
//  doppioni (profumi troppo simili tra loro), qualità (voto medio della community), uso (se ci sono abbastanza utilizzi).
// Il commento e i consigli nominano i profumi veri della collezione.
import type { Perfume, WearLog } from './types'
import { accordIt } from './italian'
import { stars } from './catalogProfile'
import { daysBetween } from '../lib/dates'

export type Soul = 'fresco' | 'aromatico' | 'dolce' | 'speziato' | 'legnoso' | 'scuro' | 'floreale' | 'fruttato'

const SOUL_OF: [RegExp, Soul][] = [
  [/^(citrus|aquatic|marine|green|ozonic|fresh|salty|mineral)$/, 'fresco'],
  [/^(aromatic|lavender|herbal|fresh spicy|anis|camphor)$/, 'aromatico'],
  [/^(vanilla|sweet|amber|caramel|honey|chocolate|cacao|almond|lactonic|balsamic|rum|whiskey|nutty)$/, 'dolce'],
  [/^(warm spicy|soft spicy|spicy|cinnamon)$/, 'speziato'],
  [/^(woody|earthy|mossy|patchouli|cedar|sandalwood)$/, 'legnoso'],
  [/^(leather|oud|tobacco|smoky|animalic|metallic)$/, 'scuro'],
  [/^(floral|white floral|yellow floral|rose|iris|violet|tuberose|powdery|musky|aldehydic)$/, 'floreale'],
  [/^(fruity|tropical|coconut|cherry)$/, 'fruttato'],
]

export const SOUL_LABEL: Record<Soul, string> = {
  fresco: 'fresca',
  aromatico: 'aromatica',
  dolce: 'dolce e ambrata',
  speziato: 'speziata',
  legnoso: 'legnosa',
  scuro: 'scura (cuoio, oud, tabacco)',
  floreale: 'floreale e cipriata',
  fruttato: 'fruttata',
}

const SOUL_NOUN: Record<Soul, string> = {
  fresco: 'freschi',
  aromatico: 'aromatici',
  dolce: 'dolci e ambrati',
  speziato: 'speziati',
  legnoso: 'legnosi',
  scuro: 'scuri',
  floreale: 'floreali',
  fruttato: 'fruttati',
}

const normAccord = (n: string) => n.toLowerCase().replace(/-/g, ' ').trim()
const soulOfAccord = (n: string): Soul | null => SOUL_OF.find(([re]) => re.test(normAccord(n)))?.[1] ?? null

/** L'anima di un profumo: la famiglia che pesa di più tra i suoi primi 4 accordi. */
export function soulOf(p: Perfume): Soul | null {
  const acc = p.catalog?.profile.accords ?? []
  const w = new Map<Soul, number>()
  for (const a of [...acc].sort((x, y) => y.pct - x.pct).slice(0, 4)) {
    const s = soulOfAccord(a.name)
    if (s) w.set(s, (w.get(s) ?? 0) + a.pct)
  }
  return [...w.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

function cosine(a: Perfume, b: Perfume): number {
  const va = new Map((a.catalog?.profile.accords ?? []).map((x) => [normAccord(x.name), x.pct]))
  const vb = new Map((b.catalog?.profile.accords ?? []).map((x) => [normAccord(x.name), x.pct]))
  let dot = 0
  for (const [k, v] of va) dot += v * (vb.get(k) ?? 0)
  const na = Math.sqrt([...va.values()].reduce((s, v) => s + v * v, 0))
  const nb = Math.sqrt([...vb.values()].reduce((s, v) => s + v * v, 0))
  return na && nb ? dot / (na * nb) : 0
}

export interface Twin {
  a: Perfume
  b: Perfume
  similarity: number
}

const lineTokens = (p: Perfume) =>
  p.name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !['le', 'la', 'l', 'eau', 'de', 'parfum', 'intense', 'elixir', 'pour', 'homme', 'the', 'by', 'edition', 'collector', 's', 'not', 'only', 'absolu', 'extreme'].includes(t))
/** Stessa marca e stessa linea (es. 9PM e 9PM Elixir). */
const sameLine = (a: Perfume, b: Perfume) => a.brand.toLowerCase() === b.brand.toLowerCase() && lineTokens(a)[0] != null && lineTokens(a)[0] === lineTokens(b)[0]

/** Coppie troppo simili: accordi molto vicini, la community dice che uno ricorda l'altro, o due versioni simili della stessa linea. */
export function twins(ps: Perfume[]): Twin[] {
  const out: Twin[] = []
  for (let i = 0; i < ps.length; i++)
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i]
      const b = ps[j]
      let sim = cosine(a, b)
      const r1 = a.catalog?.profile.remindsOf.find((r) => r.slug === b.catalog?.slug)?.ratio ?? 0
      const r2 = b.catalog?.profile.remindsOf.find((r) => r.slug === a.catalog?.slug)?.ratio ?? 0
      const remind = Math.max(r1, r2) >= 0.6 && sim >= 0.45
      // se rendono al meglio in stagioni diverse non sono doppioni: coprono momenti diversi
      const sa = a.catalog?.profile.seasons ?? {}
      const sb = b.catalog?.profile.seasons ?? {}
      const seasonGap = (['spring', 'summer', 'fall', 'winter'] as const).reduce((s, k) => s + Math.abs((sa[k] ?? 0.5) - (sb[k] ?? 0.5)), 0)
      if (seasonGap <= 1.2 && (sim >= 0.77 || remind || (sameLine(a, b) && sim >= 0.6))) out.push({ a, b, similarity: sim })
    }
  return out.sort((x, y) => y.similarity - x.similarity)
}

export interface Criterion {
  id: 'varieta' | 'stagioni' | 'occasioni' | 'doppioni' | 'qualita' | 'uso'
  label: string
  score: number
  note: string
}

export interface Advice {
  title: string
  text: string
  /** Link interno, es. alla ricerca giusta di Scopri. */
  to?: string
  cta?: string
}

export interface Review {
  score: number
  verdict: string
  criteria: Criterion[]
  comment: string[]
  advice: Advice[]
  /** Profumi considerati (posseduti e collegati al catalogo). */
  count: number
  missing: number
}

const SEASON_KEYS = ['spring', 'summer', 'fall', 'winter'] as const
const SEASON_WORD: Record<(typeof SEASON_KEYS)[number], string> = { spring: 'primavera', summer: 'estate', fall: 'autunno', winter: 'inverno' }
const SEASON_PHRASE: Record<(typeof SEASON_KEYS)[number], string> = { spring: 'In primavera', summer: "D'estate", fall: "D'autunno", winter: "D'inverno" }
const clamp = (v: number) => Math.max(0, Math.min(10, v))
const r1 = (v: number) => Math.round(v * 10) / 10
const fmt = (v: number) => r1(v).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const names = (ps: Perfume[], n = 3) => {
  const xs = ps.slice(0, n).map((p) => p.name)
  const more = ps.length > n ? ` e altri ${ps.length - n}` : ''
  return xs.length <= 1 ? xs.join('') + more : more ? xs.join(', ') + more : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`
}

export function reviewCollection(perfumes: Perfume[], logs: WearLog[], today: string, missingAccords: string[] = []): Review | null {
  const owned = perfumes.filter((p) => !p.placeholder && p.status === 'posseduto')
  const ps = owned.filter((p) => p.catalog)
  if (ps.length < 3) return null
  const n = ps.length

  // 1) varietà
  const souls = new Map<Soul, Perfume[]>()
  for (const p of ps) {
    const s = soulOf(p)
    if (s) souls.set(s, [...(souls.get(s) ?? []), p])
  }
  const shares = [...souls.entries()].map(([s, list]) => ({ s, list, share: list.length / n })).sort((a, b) => b.list.length - a.list.length)
  const entropy = -shares.reduce((sum, x) => sum + x.share * Math.log(x.share), 0)
  const effective = Math.exp(entropy)
  const dominant = shares[0]
  const absent = (['fresco', 'aromatico', 'dolce', 'speziato', 'legnoso', 'scuro', 'floreale', 'fruttato'] as Soul[]).filter((s) => !souls.has(s))
  const varieta = clamp((effective / 6) * 10 - Math.max(0, dominant.share - 0.3) * 15)

  // 2) stagioni: quante buone opzioni per stagione (3 bastano)
  // un profumo "è di" una stagione se lì rende quasi al massimo (le stagioni della scheda sono relative al profumo)
  const bySeason = SEASON_KEYS.map((k) => ({ k, list: ps.filter((p) => (p.catalog!.profile.seasons[k] ?? 0) >= 0.85) }))
  const target = Math.max(3, Math.round(n * 0.2))
  const counts = bySeason.map((x) => x.list.length)
  const minC = Math.min(...counts)
  const maxC = Math.max(...counts)
  const stagioni = clamp(10 * (0.6 * Math.min(1, minC / target) + 0.4 * Math.min(1, minC / Math.max(1, maxC) / 0.6)))
  const weakSeason = [...bySeason].sort((a, b) => a.list.length - b.list.length)[0]
  const strongSeason = [...bySeason].sort((a, b) => b.list.length - a.list.length)[0]

  // 3) occasioni: giorno/lavoro, sera, caldo
  const day = ps.filter((p) => (p.catalog!.profile.night ?? 0.5) <= 0.55 && (p.catalog!.profile.sillage ?? 0.5) < 0.7)
  const night = ps.filter((p) => (p.catalog!.profile.night ?? 0.5) >= 0.5)
  const hot = ps.filter((p) => (p.catalog!.profile.seasons.summer ?? 0) >= 0.6)
  const occ = [
    { label: 'di giorno e al lavoro', list: day },
    { label: 'la sera', list: night },
    { label: 'quando fa caldo', list: hot },
  ]
  const occasioni = clamp((occ.reduce((s, o) => s + Math.min(1, o.list.length / 3), 0) / 3) * 10)
  const weakOcc = [...occ].sort((a, b) => a.list.length - b.list.length)[0]

  // 4) doppioni
  const tw = twins(ps)
  const doppioni = clamp(10 - tw.length * 1.2)

  // 5) qualità secondo la community
  const rated = ps.filter((p) => p.catalog!.profile.rating != null)
  const avgStars = rated.length ? rated.reduce((s, p) => s + stars(p.catalog!.profile.rating)!, 0) / rated.length : 4
  const qualita = clamp(((avgStars - 3.6) / 0.9) * 10)
  const weakest = [...rated].sort((a, b) => (a.catalog!.profile.rating ?? 1) - (b.catalog!.profile.rating ?? 1)).filter((p) => stars(p.catalog!.profile.rating)! < 4)

  // 6) uso: conta solo con abbastanza utilizzi registrati
  const recent = logs.filter((l) => daysBetween(l.date, today) <= 60)
  const enoughLogs = recent.length >= 15
  const worn = new Set(recent.map((l) => l.perfumeId))
  const idle = owned.filter((p) => !worn.has(p.id))
  const uso = clamp((worn.size / Math.max(1, owned.length)) * 10 / 0.6)

  const criteria: Criterion[] = [
    { id: 'varieta', label: 'Varietà', score: r1(varieta), note: `${souls.size} anime diverse su 8; la più presente è ${SOUL_LABEL[dominant.s]} (${dominant.list.length} su ${n})` },
    { id: 'stagioni', label: 'Stagioni', score: r1(stagioni), note: bySeason.map((x) => `${SEASON_WORD[x.k]} ${x.list.length}`).join(' · ') },
    { id: 'occasioni', label: 'Occasioni', score: r1(occasioni), note: `giorno ${day.length} · sera ${night.length} · caldo ${hot.length}` },
    { id: 'doppioni', label: 'Doppioni', score: r1(doppioni), note: tw.length ? `${tw.length} ${tw.length === 1 ? 'coppia troppo simile' : 'coppie troppo simili'}` : 'nessun doppione' },
    { id: 'qualita', label: 'Qualità', score: r1(qualita), note: `media community ${avgStars.toLocaleString('it-IT', { maximumFractionDigits: 1 })}★` },
  ]
  if (enoughLogs) criteria.push({ id: 'uso', label: 'Uso', score: r1(uso), note: `${worn.size} su ${owned.length} usati negli ultimi 60 giorni` })

  const weights: Record<Criterion['id'], number> = { varieta: 0.22, stagioni: 0.2, occasioni: 0.16, doppioni: 0.16, qualita: 0.16, uso: 0.1 }
  const wsum = criteria.reduce((s, c) => s + weights[c.id], 0)
  const score = r1(criteria.reduce((s, c) => s + c.score * weights[c.id], 0) / wsum)
  const verdict = score >= 8.5 ? 'Eccellente' : score >= 7.5 ? 'Molto buona' : score >= 6.5 ? 'Buona, ma sbilanciata' : score >= 5.5 ? 'Discreta' : 'Da costruire'

  // ---------- commento ----------
  const comment: string[] = []
  comment.push(
    dominant.share >= 0.4
      ? `È una collezione ${SOUL_LABEL[dominant.s]}: ${dominant.list.length} profumi su ${n} hanno quell'anima. Sai cosa ti piace, ma rischi di indossare sempre la stessa sensazione.`
      : `È una collezione varia: la parte più grande è ${SOUL_LABEL[dominant.s]}, ma solo ${dominant.list.length} profumi su ${n}.`,
  )
  if (qualita >= 7) comment.push(`La scelta dei singoli profumi è buona: la community li vota in media ${fmt(avgStars)}★, non ci sono acquisti sbagliati evidenti.`)
  else comment.push(`Il livello medio è ${avgStars >= 4 ? 'discreto' : 'basso'}: la community li vota in media ${fmt(avgStars)}★.`)
  if (weakSeason.list.length * 2 < strongSeason.list.length && weakSeason.list.length > 2)
    comment.push(`È sbilanciata verso ${SEASON_WORD[strongSeason.k] === 'inverno' ? "l'inverno" : SEASON_WORD[strongSeason.k] === 'autunno' ? "l'autunno" : SEASON_WORD[strongSeason.k] === 'estate' ? "l'estate" : 'la primavera'}: ${strongSeason.list.length} profumi ci rendono al meglio, contro ${weakSeason.list.length} per ${SEASON_WORD[weakSeason.k] === 'estate' ? "l'estate" : SEASON_WORD[weakSeason.k] === 'inverno' ? "l'inverno" : SEASON_WORD[weakSeason.k] === 'autunno' ? "l'autunno" : 'la primavera'}.`)
  if (weakSeason.list.length <= 2)
    comment.push(
      `${SEASON_PHRASE[weakSeason.k]} sei scoperto: ${weakSeason.list.length === 0 ? 'nessuno dei tuoi profumi rende bene' : `solo ${names(weakSeason.list)} ${weakSeason.list.length === 1 ? 'rende' : 'rendono'} bene`}.`,
    )
  else if (weakOcc.list.length <= 2) comment.push(`Hai poco da mettere ${weakOcc.label}: ${weakOcc.list.length ? names(weakOcc.list) : 'nessuno'}.`)
  if (tw.length) comment.push(`${tw.length === 1 ? 'Una coppia si somiglia' : `${tw.length} coppie si somigliano`} troppo: ${tw.slice(0, 2).map((t) => `${t.a.name} e ${t.b.name}`).join('; ')}.`)

  // ---------- consigli ----------
  const advice: Advice[] = []
  if (weakSeason.list.length <= 2) {
    advice.push({
      title: `Prendi un profumo per ${SEASON_WORD[weakSeason.k] === 'estate' ? "l'estate" : SEASON_WORD[weakSeason.k] === 'inverno' ? "l'inverno" : SEASON_WORD[weakSeason.k] === 'autunno' ? "l'autunno" : 'la primavera'}`,
      text: `È il buco più grande: ${weakSeason.list.length} ${weakSeason.list.length === 1 ? 'opzione' : 'opzioni'} su ${n}. È il prossimo acquisto che cambia di più la collezione.`,
      to: '/scopri?modo=scoperta',
      cta: 'Cerca in Scopri',
    })
  }
  if (dominant.share >= 0.4) {
    advice.push({
      title: `Basta ${SOUL_NOUN[dominant.s]} per un po'`,
      text: `Ne hai già ${dominant.list.length}: un altro aggiungerebbe poco. Punta su qualcosa ${absent.includes('fresco') || (souls.get('fresco')?.length ?? 0) < 2 ? 'di fresco' : 'di diverso'}.`,
      to: (souls.get('fresco')?.length ?? 0) < 2 ? '/scopri?modo=fresco' : '/scopri?modo=nuove',
      cta: 'Vedi le proposte',
    })
  }
  for (const t of tw.slice(0, 2)) {
    const keep = (t.a.catalog!.profile.rating ?? 0) >= (t.b.catalog!.profile.rating ?? 0) ? t.a : t.b
    const drop = keep === t.a ? t.b : t.a
    advice.push({
      title: `${t.a.name} e ${t.b.name} fanno lo stesso lavoro`,
      text: `${sameLine(t.a, t.b) ? 'Stessa linea e accordi simili' : 'Hanno accordi molto simili'}: nello stesso giorno sceglieresti l'uno o l'altro. Se uno dei due ti serve meno, ${drop.name} è il candidato da vendere o scambiare: la community preferisce ${keep.name}.`,
      to: `/profumo/${drop.id}`,
      cta: 'Apri la scheda',
    })
  }
  if (missingAccords.length) {
    advice.push({
      title: `Prova ${missingAccords.slice(0, 2).map((a) => accordIt(a).toLowerCase()).join(' o ')}`,
      text: `Nessuno dei tuoi profumi ha ${missingAccords.length > 1 ? 'questi accordi' : 'questo accordo'}: è il modo più semplice per allargare il tuo gusto.`,
      to: '/scopri?modo=nuove',
      cta: 'Note che non hai',
    })
  }
  if (weakest.length) {
    const w = weakest[0]
    advice.push({
      title: `${w.name} è il più debole`,
      text: `Ha ${fmt(stars(w.catalog!.profile.rating)!)}★ dalla community, il voto più basso della collezione. Se non è uno dei tuoi preferiti, è il primo da sostituire.`,
      to: `/profumo/${w.id}`,
      cta: 'Apri la scheda',
    })
  }
  if (enoughLogs && idle.length) {
    advice.push({
      title: `${idle.length === 1 ? 'Un profumo è fermo' : `${idle.length} profumi sono fermi`} da 2 mesi`,
      text: `${names(idle)}: indossali questa settimana, oppure valuta se ti servono davvero.`,
    })
  }
  if (!advice.length) advice.push({ title: 'Collezione completa', text: 'Non ci sono buchi evidenti: il prossimo acquisto può essere solo per piacere. Guarda il tuo DNA in Scopri.', to: '/scopri?modo=dna', cta: 'Il tuo DNA' })

  return { score, verdict, criteria, comment, advice: advice.slice(0, 5), count: n, missing: owned.length - n }
}
