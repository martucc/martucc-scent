// Tasto/gesture "indietro" di Android: prima chiude il pannello aperto, poi torna alla schermata precedente.
// Solo dalla prima schermata l'app va in secondo piano (non si chiude).
import { useEffect } from 'react'

const stack: (() => void)[] = []

/** Registra una funzione da chiamare col tasto indietro mentre `active` è vero (es. un pannello aperto). */
export function useBackHandler(active: boolean, handler: () => void) {
  useEffect(() => {
    if (!active) return
    stack.push(handler)
    return () => {
      const i = stack.lastIndexOf(handler)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [active, handler])
}

/** true se un pannello ha gestito l'evento. */
export function popBack(): boolean {
  const h = stack.pop()
  if (!h) return false
  h()
  return true
}
