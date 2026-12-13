import type { Perfume } from '../domain/types'

/**
 * COLLEZIONE INIZIALE
 *
 * Contiene solo i due profumi citati nel brief. Tutti gli altri si aggiungono dall'app
 * (Collezione → +). Per precaricarne altri basta aggiungerli a questo array.
 *
 * Valori marcati "da verificare" (formato, ml, prezzo, negozio, data) vanno confermati da Martucc.
 * Il seed viene caricato solo al primo avvio: dopo, i dati vivono nella memoria locale del telefono.
 */

const leMaleLeParfum: Perfume = {
  id: 'jpg-le-male-le-parfum',
  brand: 'Jean Paul Gaultier',
  name: 'Le Male Le Parfum',
  concentration: 'EDP',
  bottleMl: 125, // da verificare
  mlEstimated: 125, // da verificare
  notes: {
    top: ['cardamomo'],
    heart: ['lavanda', 'iris'],
    base: ['vaniglia', 'legni'],
  },
  families: ['ambrata', 'fougère', 'legnosa'],
  seasons: ['autunno', 'inverno'],
  occasions: ['lavoro', 'università', 'sera', 'appuntamento'],
  longevity: 5,
  projection: 4,
  character: 'Dolce e pulito',
  pricePaid: null, // da verificare
  shop: '',
  purchaseDate: null,
  rating: 9, // da verificare
  status: 'posseduto',
}

const leBeauParadiseGarden: Perfume = {
  id: 'jpg-le-beau-paradise-garden',
  brand: 'Jean Paul Gaultier',
  name: 'Le Beau Paradise Garden',
  concentration: 'EDP',
  bottleMl: 125, // da verificare
  mlEstimated: 125,
  notes: {
    top: ['note verdi', 'acqua di cocco'],
    heart: ['fico'],
    base: ['legni'],
  },
  families: ['fresca', 'aromatica', 'legnosa'],
  seasons: ['primavera', 'estate'],
  occasions: ['università', 'viaggio', 'appuntamento'],
  longevity: 3,
  projection: 3,
  character: 'Verde, solare e cremoso',
  pricePaid: null,
  shop: '',
  purchaseDate: null,
  rating: 8, // da verificare quando arriva
  status: 'in_arrivo',
  statusNote: 'Lo consegna Sabina',
}

export const SEED_PERFUMES: Perfume[] = [
  leMaleLeParfum,
  leBeauParadiseGarden,
]
