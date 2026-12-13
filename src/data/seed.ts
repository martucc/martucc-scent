import type { Perfume } from '../domain/types'

/**
 * COLLEZIONE INIZIALE: vuota.
 * I profumi si aggiungono dall'app (Collezione → +, Catalogo) oppure si importano da file
 * (Collezione → Importa). La collezione personale non sta nel codice, che è pubblico.
 */
export const SEED_PERFUMES: Perfume[] = []
