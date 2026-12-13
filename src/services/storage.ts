import { Preferences } from '@capacitor/preferences'
import type { AppData } from '../domain/types'
import { SEED_PERFUMES } from '../data/seed'

/**
 * Salvataggio locale. Su Android usa Capacitor Preferences (SharedPreferences),
 * nel browser usa localStorage. Nessun dato lascia il telefono.
 */
const KEY = 'martucc-scent:data'

export function initialData(): AppData {
  return { version: 1, perfumes: structuredClone(SEED_PERFUMES), logs: [], lastWeather: null }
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
    return { ...initialData(), ...parsed }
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

export function exportJSON(data: AppData): string {
  return JSON.stringify(data, null, 2)
}

export function importJSON(text: string): AppData {
  const parsed = JSON.parse(text) as AppData
  if (parsed.version !== 1 || !Array.isArray(parsed.perfumes) || !Array.isArray(parsed.logs)) {
    throw new Error('File di backup non valido')
  }
  return parsed
}
