import type { Concentration, Family, Intensity, Occasion, OutfitColors, OutfitStyle, PerfumeStatus, Season, Setting } from './types'

export const OCCASIONS: readonly Occasion[] = ['lavoro', 'università', 'sera', 'appuntamento', 'palestra', 'viaggio']
export const SETTINGS: readonly Setting[] = ['chiuso', 'misto', 'aperto']
export const STYLES: readonly OutfitStyle[] = ['casual', 'smart', 'elegante', 'sportivo']
export const COLORS: readonly OutfitColors[] = ['scuri', 'neutri', 'chiari', 'colorati']
export const INTENSITIES: readonly Intensity[] = ['leggera', 'media', 'decisa']
export const SEASONS: readonly Season[] = ['primavera', 'estate', 'autunno', 'inverno']
export const FAMILIES: readonly Family[] = ['agrumata', 'acquatica', 'fresca', 'aromatica', 'fougère', 'floreale', 'chypre', 'legnosa', 'speziata', 'cuoio', 'ambrata', 'gourmand']
export const CONCENTRATIONS: readonly Concentration[] = ['Cologne', 'EDT', 'EDP', 'Parfum', 'Elixir', 'Extrait']
export const STATUSES: readonly PerfumeStatus[] = ['posseduto', 'in_arrivo', 'finito', 'venduto']

export const STATUS_LABEL: Record<PerfumeStatus, string> = {
  posseduto: 'Posseduto',
  in_arrivo: 'In arrivo',
  finito: 'Finito',
  venduto: 'Venduto',
}

export const OCCASION_ICON: Record<Occasion, string> = {
  lavoro: '💼',
  università: '🎓',
  sera: '🌙',
  appuntamento: '🥂',
  palestra: '🏋️',
  viaggio: '✈️',
}
