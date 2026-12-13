import type { Weather } from '../domain/types'

/** Lugo (RA), Emilia-Romagna. */
export const LUGO = { name: 'Lugo', lat: 44.4214, lon: 11.9106 }

/**
 * Meteo da Open-Meteo (gratuito, senza chiave). Se la rete manca, l'app usa
 * l'ultimo dato salvato o l'inserimento manuale: il consiglio funziona sempre offline.
 */
export async function fetchWeather(signal?: AbortSignal): Promise<Weather> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${LUGO.lat}&longitude=${LUGO.lon}` +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&wind_speed_unit=kmh&timezone=Europe%2FRome'
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Meteo non disponibile (${res.status})`)
  const json = await res.json()
  const c = json.current
  return {
    tempC: Math.round(c.temperature_2m * 10) / 10,
    humidity: Math.round(c.relative_humidity_2m),
    windKmh: Math.round(c.wind_speed_10m),
    code: c.weather_code,
    source: 'online',
    fetchedAt: new Date().toISOString(),
  }
}

export function weatherLabel(code?: number): string {
  if (code == null) return ''
  if (code === 0) return 'Sereno'
  if (code <= 2) return 'Poco nuvoloso'
  if (code === 3) return 'Coperto'
  if (code <= 48) return 'Nebbia'
  if (code <= 57) return 'Pioviggine'
  if (code <= 67) return 'Pioggia'
  if (code <= 77) return 'Neve'
  if (code <= 82) return 'Rovesci'
  if (code <= 86) return 'Neve'
  return 'Temporale'
}

export function weatherIcon(code?: number): string {
  if (code == null) return '◐'
  if (code === 0) return '☀︎'
  if (code <= 2) return '⛅︎'
  if (code === 3) return '☁︎'
  if (code <= 48) return '≋'
  if (code <= 67 || (code >= 80 && code <= 82)) return '☂︎'
  if (code <= 86) return '❄︎'
  return 'ϟ'
}
