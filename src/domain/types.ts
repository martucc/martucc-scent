// Modello dati di Martucc Scent. Tutto è serializzabile in JSON e salvato in locale.
import type { CatalogProfile, SearchHit } from '../services/scentrev'

export type Concentration = 'Cologne' | 'EDT' | 'EDP' | 'Parfum' | 'Elixir' | 'Extrait'

export type Family =
  | 'agrumata'
  | 'aromatica'
  | 'acquatica'
  | 'fresca'
  | 'floreale'
  | 'fougère'
  | 'legnosa'
  | 'ambrata'
  | 'speziata'
  | 'gourmand'
  | 'cuoio'
  | 'chypre'

export type Season = 'primavera' | 'estate' | 'autunno' | 'inverno'

export type Occasion = 'lavoro' | 'università' | 'sera' | 'appuntamento' | 'palestra' | 'viaggio'

export type Setting = 'chiuso' | 'aperto' | 'misto'

export type OutfitStyle = 'casual' | 'smart' | 'elegante' | 'sportivo'

export type OutfitColors = 'scuri' | 'neutri' | 'chiari' | 'colorati'

export type Intensity = 'leggera' | 'media' | 'decisa'

/** posseduto = consigliabile; in_arrivo = escluso finché non arriva; finito/venduto = solo storico. */
export type PerfumeStatus = 'posseduto' | 'in_arrivo' | 'finito' | 'venduto'

/** Scala 1-5 usata per longevità e proiezione. */
export type Level = 1 | 2 | 3 | 4 | 5

export interface Notes {
  top: string[]
  heart: string[]
  base: string[]
}

/** mia = scattata o scelta da te; negozio = ScentRev; obf = Open Beauty Facts (CC BY-SA). */
export type PhotoSource = 'mia' | 'negozio' | 'obf'

export interface Perfume {
  id: string
  brand: string
  name: string
  /** null = non indicata. */
  concentration: Concentration | null
  /** Formato della bottiglia in ml (es. 75, 125). null = non indicato. */
  bottleMl: number | null
  /** ml residui stimati al momento dell'ultima modifica manuale. Gli spruzzi del diario vengono sottratti. */
  mlEstimated: number | null
  notes: Notes
  /** La prima famiglia è quella principale. */
  families: Family[]
  seasons: Season[]
  occasions: Occasion[]
  longevity: Level
  projection: Level
  /** Descrizione breve del carattere, usata nella motivazione (es. "dolce e pulito"). */
  character: string
  pricePaid: number | null
  shop: string
  /** ISO yyyy-mm-dd */
  purchaseDate: string | null
  /** Voto personale 1-10. null = non ancora votato. */
  rating: number | null
  status: PerfumeStatus
  /** Testo libero, es. "consegna Sabina". */
  statusNote?: string
  /** Foto: data URL scattata/scelta dal telefono oppure URL dell'immagine del catalogo. */
  image?: string
  /** Da dove viene la foto: tua, negozio ScentRev o Open Beauty Facts. */
  imageSource?: PhotoSource
  /** Id della voce del catalogo abbinata (vecchie versioni). */
  catalogId?: string
  /** Scheda del catalogo ScentRev abbinata (dati veri della community). */
  catalog?: CatalogLink
  /** Esito dell'ultima ricerca nel catalogo, se non è andata a buon fine. */
  match?: MatchState
  /** Ricerca per abbinare il profumo al catalogo (brand + nome esatto + concentrazione). */
  catalogQuery?: string
  /** Varianti simili da non confondere nell'abbinamento. */
  matchWarning?: string
  /** true se famiglie/stagioni/occasioni/longevità/proiezione sono stime da verificare. */
  profileEstimated?: boolean
  /** true per gli slot ancora da compilare: esclusi dai consigli e dalle statistiche. */
  placeholder?: boolean
}

export interface CatalogLink {
  slug: string
  /** trovato = abbinato in automatico; scelto = scelto a mano da Martucc. */
  how: 'trovato' | 'scelto'
  profile: CatalogProfile
  /** ISO datetime */
  fetchedAt: string
}

export interface MatchState {
  status: 'da_scegliere' | 'non_trovato' | 'errore'
  options?: SearchHit[]
  error?: string
  at: string
}

/** Un profumo che Martucc vorrebbe comprare (dal catalogo o dai consigli). */
export interface WishItem {
  slug: string
  name: string
  brand: string
  addedAt: string
  image?: string
  note?: string
}

/** Un consiglio d'acquisto con i motivi, calcolato dai dati del catalogo. */
export interface DiscoverRun {
  at: string
  summary?: string
  items: Suggestion[]
  /** Solo per la ricerca su misura: i filtri usati. */
  query?: import('../services/discover').DiscoverQuery
}

export interface Suggestion {
  slug: string
  name: string
  brand: string
  score: number
  /** Frasi brevi già pronte da mostrare (es. "Ricorda Le Male Le Parfum"). */
  reasons: string[]
  /** Etichetta breve sul perché è in lista (es. "Ricorda Le Male", "Nuovo: cuoio", "Serata fuori"). */
  kind: string
  profile?: CatalogProfile
  image?: string
}

export interface Weather {
  tempC: number
  humidity: number
  windKmh: number
  /** Codice meteo WMO, se disponibile. */
  code?: number
  source: 'online' | 'cache' | 'manuale'
  /** ISO datetime della rilevazione. */
  fetchedAt: string
}

export interface Outfit {
  style: OutfitStyle
  colors: OutfitColors
}

export interface DayContext {
  /** ISO yyyy-mm-dd */
  date: string
  weather: Weather
  occasion: Occasion
  setting: Setting
  outfit: Outfit
  intensity: Intensity
}

export interface WearLog {
  id: string
  perfumeId: string
  /** ISO yyyy-mm-dd */
  date: string
  occasion: Occasion
  setting: Setting
  weather: Pick<Weather, 'tempC' | 'humidity' | 'windKmh'>
  sprays: number
  /** Ore di durata percepita, compilabile a fine giornata. */
  durationHours: number | null
  compliments: number
  outfit: Outfit
  note?: string
}

export interface AppData {
  version: 1
  perfumes: Perfume[]
  logs: WearLog[]
  lastWeather: Weather | null
  /** Ultime scelte della schermata Oggi, per ritrovarle all'apertura. */
  todayPrefs?: Omit<DayContext, 'date' | 'weather'>
  settings?: AppSettings
  wishlist?: WishItem[]
  /** Ultimi consigli d'acquisto calcolati, con la data. */
  discover?: { at: string; summary?: string; items: Suggestion[] }
  /** Risultati delle ricerche di Scopri, per ricerca (id del preset o "su-misura"). */
  discoverRuns?: Record<string, DiscoverRun>
  /** true dopo la guida del primo avvio. */
  onboarded?: boolean
  /** Versione del seed già applicata (per aggiornare chi aveva installato una versione precedente). */
  seedVersion?: number
}

export interface AppSettings {
  /** Chiave personale ScentRev per il catalogo. Resta solo sul telefono. */
  scentrevKey?: string
  /** Colore d'accento dell'interfaccia. */
  accent?: Accent
  /** Per i consigli: profumi da uomo, unisex o tutti. */
  audience?: 'uomo' | 'donna' | 'tutti'
}

export type Accent = 'ghiaccio' | 'lavanda' | 'menta' | 'argento'
