// Foto vere dei flaconi, da fonti pubbliche e lecite:
// 1) negozio ScentRev (foto ufficiali dei prodotti che vende);
// 2) Open Beauty Facts (database aperto, foto con licenza CC BY-SA).
// La foto trovata viene scaricata e salvata sul telefono, così si vede sempre, anche offline.
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { pickMatch, slugify } from '../domain/catalogMatch'
import type { PhotoSource } from '../domain/types'
import { log, shopImage } from './scentrev'

export interface FoundPhoto {
  url: string
  source: Exclude<PhotoSource, 'mia'>
}

const OBF_SEARCH = 'https://world.openbeautyfacts.org/cgi/search.pl'

type Obj = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Toglie dal nome del prodotto formato e confezione ("100 ml", "spray", "eau de toilette"), che non distinguono il profumo. */
export function cleanProductName(n: string): string {
  return n
    .replace(/\b\d+([.,]\d+)?\s?(ml|fl\.?\s?oz|oz)\b/gi, ' ')
    .replace(/\b(vaporisateur|vaporizador|vaporizzatore|natural spray|spray|flacon|bottle|tester)\b/gi, ' ')
    .replace(/\beau de toilette\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Sceglie tra i prodotti di Open Beauty Facts quello dello stesso profumo. */
export function pickObf(name: string, brand: string, products: Obj[]): string | null {
  const hits = products
    .map((p) => {
      const img = str(p.image_front_url) || str(p.image_url)
      const pBrand = str(p.brands).split(',')[0]?.trim() ?? ''
      const pName = cleanProductName(str(p.product_name))
      return img.startsWith('https://') && pName ? { slug: slugify(`${pBrand} ${pName}`) || str(p.code), name: pName, brand: pBrand, img } : null
    })
    .filter((h): h is NonNullable<typeof h> => !!h)
  const r = pickMatch(brand, name, hits)
  return r.status === 'trovato' ? (hits.find((h) => h.slug === r.hit.slug)?.img ?? null) : null
}

/** Cerca su Open Beauty Facts una foto frontale dello stesso profumo (stessa marca, stesso nome, nessuna variante in più). */
export async function obfImage(name: string, brand: string): Promise<string | null> {
  try {
    const q = new URLSearchParams({ search_terms: `${brand} ${name}`, json: '1', page_size: '12', fields: 'code,product_name,brands,image_front_url,image_url' })
    const res = await fetch(`${OBF_SEARCH}?${q}`, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) {
      log('foto open beauty facts', false, `HTTP ${res.status}`)
      return null
    }
    const data = (await res.json()) as { products?: Obj[] }
    return pickObf(name, brand, data.products ?? [])
  } catch (e) {
    log('foto open beauty facts', false, (e as Error).message)
    return null
  }
}

/** Prima il negozio ScentRev, poi Open Beauty Facts. */
export async function findPhoto(name: string, brand: string): Promise<FoundPhoto | null> {
  const shop = await shopImage(name, brand)
  if (shop) return { url: shop, source: 'negozio' }
  const obf = await obfImage(name, brand)
  if (obf) return { url: obf, source: 'obf' }
  return null
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ko(new Error('immagine non leggibile'))
    i.src = src
  })
}

/** Scarica la foto e la rimpicciolisce (lato lungo 520 px, JPEG) per salvarla sul telefono. */
export async function downloadPhoto(url: string): Promise<string | null> {
  try {
    let dataUrl: string
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({ url, responseType: 'blob', connectTimeout: 15000, readTimeout: 15000 })
      if (res.status < 200 || res.status >= 300 || typeof res.data !== 'string') throw new Error(`HTTP ${res.status}`)
      const type = String(res.headers['Content-Type'] ?? res.headers['content-type'] ?? 'image/jpeg').split(';')[0]
      if (!type.startsWith('image/')) throw new Error(`non è un'immagine (${type})`)
      dataUrl = `data:${type};base64,${res.data}`
    } else {
      const res = await fetch(url, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      dataUrl = await new Promise<string>((ok, ko) => {
        const r = new FileReader()
        r.onload = () => ok(String(r.result))
        r.onerror = () => ko(new Error('lettura non riuscita'))
        r.readAsDataURL(blob)
      })
    }
    const img = await loadImage(dataUrl)
    const scale = Math.min(1, 520 / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    log('foto scaricata', true, new URL(url).hostname)
    return canvas.toDataURL('image/jpeg', 0.86)
  } catch (e) {
    log('download foto', false, `${new URL(url).hostname}: ${(e as Error).message}`)
    return null
  }
}

/** Trova e salva la foto: se il download non riesce tiene il link (l'app prova comunque a mostrarlo). */
export async function fetchPhoto(name: string, brand: string): Promise<{ image: string; imageSource: Exclude<PhotoSource, 'mia'> } | null> {
  const found = await findPhoto(name, brand)
  if (!found) return null
  const saved = await downloadPhoto(found.url)
  return { image: saved ?? found.url, imageSource: found.source }
}
