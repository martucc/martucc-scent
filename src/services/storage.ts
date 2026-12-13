import { Preferences } from '@capacitor/preferences'
import type { AppData } from '../domain/types'
import { SEED_PERFUMES } from '../data/seed'

/**
 * Salvataggio locale. Su Android usa Capacitor Preferences (SharedPreferences),
 * nel browser usa localStorage. Nessun dato lascia il telefono.
 */
const KEY = 'martucc-scent:data'

/** Aumentare quando cambia data/seed.ts. */
export const SEED_VERSION = 2

export function initialData(): AppData {
  return { version: 1, perfumes: structuredClone(SEED_PERFUMES), logs: [], lastWeather: null, seedVersion: SEED_VERSION }
}

/** Profumi precaricati dalla v0.1, rimossi dalla v0.2 (la collezione si importa da file). */
const V1_SEED_IDS = ['jpg-le-male-le-parfum', 'jpg-le-beau-paradise-garden']

/**
 * Chi aveva la v0.1 perde i due profumi precaricati con valori stimati; quelli aggiunti a mano
 * e il diario restano. Importando il file della collezione tornano con i dati giusti e lo stesso id.
 */
export function migrate(data: AppData): AppData {
  if ((data.seedVersion ?? 1) >= SEED_VERSION) return data
  return { ...data, perfumes: data.perfumes.filter((p) => !V1_SEED_IDS.includes(p.id)), seedVersion: SEED_VERSION }
}

let memoryFallback: string | null = null

export async function loadData(): Promise<AppData> {
  let raw: string | null = null
  try {
    raw = (await Preferences.get({ key: KEY })).value
  } catch {
    raw = memoryFallback
  }
  if (!raw) return initialData()
  try {
    const parsed = JSON.parse(raw) as AppData
    if (parsed.version !== 1 || !Array.isArray(parsed.perfumes)) return initialData()
    return migrate({ ...initialData(), seedVersion: undefined, ...parsed })
  } catch {
    return initialData()
  }
}

export async function saveData(data: AppData): Promise<void> {
  const raw = JSON.stringify(data)
  memoryFallback = raw
  try {
    await Preferences.set({ key: KEY, value: raw })
  } catch {
    /* storage non disponibile: resta in memoria per la sessione */
  }
}

/** Il backup non contiene la chiave ScentRev. */
export function exportJSON(data: AppData): string {
  const { settings: _settings, ...rest } = data
  void _settings
  return JSON.stringify(rest, null, 2)
}

export function importJSON(text: string): AppData {
  const parsed = JSON.parse(text) as AppData
  if (parsed.version !== 1 || !Array.isArray(parsed.perfumes) || !Array.isArray(parsed.logs)) {
    throw new Error('File di backup non valido')
  }
  return parsed
}
