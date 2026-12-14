// Ricerca nel catalogo in sottofondo: continua anche se si cambia schermata.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from './store'
import { lookupPerfume, needsCatalog, type LookupOutcome } from '../services/enrich'
import { CatalogError } from '../services/scentrev'
import { fetchPhoto } from '../services/photos'

export interface JobRow {
  id: string
  name: string
  outcome: LookupOutcome | 'in_corso' | 'in_coda'
  text: string
}

export interface JobState {
  running: boolean
  rows: JobRow[]
  fatal: string | null
  finishedAt: string | null
}

interface Ctx {
  job: JobState
  /** Cerca i profumi indicati (default: tutti quelli senza scheda). */
  start: (ids?: string[]) => void
  dismiss: () => void
}

const JobCtx = createContext<Ctx | null>(null)
const EMPTY: JobState = { running: false, rows: [], fatal: null, finishedAt: null }

export function CatalogJobProvider({ children }: { children: ReactNode }) {
  const { data, dispatch } = useStore()
  const [job, setJob] = useState<JobState>(EMPTY)
  const busy = useRef(false)
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])

  async function start(ids?: string[]) {
    if (busy.current) return
    const key = dataRef.current.settings?.scentrevKey ?? ''
    const list = dataRef.current.perfumes.filter((p) => (ids ? ids.includes(p.id) : needsCatalog(p)))
    if (!list.length) return
    busy.current = true
    const rows: JobRow[] = list.map((p) => ({ id: p.id, name: p.name, outcome: 'in_coda', text: '' }))
    const set = (r: JobRow[], extra: Partial<JobState> = {}) => setJob((j) => ({ ...j, ...extra, rows: [...r] }))
    set(rows, { running: true, fatal: null, finishedAt: null })
    if (!key.trim()) {
      set(rows, { running: false, fatal: 'Serve la chiave ScentRev: aggiungila in Profilo → Catalogo.' })
      busy.current = false
      return
    }
    for (let i = 0; i < list.length; i++) {
      rows[i] = { ...rows[i], outcome: 'in_corso' }
      set(rows)
      const current = dataRef.current.perfumes.find((p) => p.id === list[i].id) ?? list[i]
      try {
        const r = await lookupPerfume(key, current)
        const { id, ...patch } = r.perfume
        dispatch({ type: 'patchPerfume', id, patch })
        rows[i] = { ...rows[i], outcome: r.outcome, text: r.text }
        set(rows)
      } catch (e) {
        const msg = e instanceof CatalogError ? e.message : (e as Error).message
        rows[i] = { ...rows[i], outcome: 'errore', text: msg }
        set(rows, { running: false, fatal: msg, finishedAt: new Date().toISOString() })
        busy.current = false
        return
      }
    }
    // Foto mancanti dei profumi già collegati (fonti pubbliche, senza chiave).
    for (const p of dataRef.current.perfumes.filter((x) => x.catalog && !x.image)) {
      const photo = await fetchPhoto(p.catalog!.profile.name || p.name, p.catalog!.profile.brand || p.brand)
      if (photo) dispatch({ type: 'patchPerfume', id: p.id, patch: photo })
    }
    set(rows, { running: false, finishedAt: new Date().toISOString() })
    busy.current = false
  }

  return <JobCtx.Provider value={{ job, start, dismiss: () => !busy.current && setJob(EMPTY) }}>{children}</JobCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCatalogJob() {
  const c = useContext(JobCtx)
  if (!c) throw new Error('useCatalogJob fuori dal provider')
  return c
}
