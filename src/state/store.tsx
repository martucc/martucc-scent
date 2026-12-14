import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import type { AppData, AppSettings, DayContext, Perfume, Weather, WearLog } from '../domain/types'
import { ML_PER_SPRAY } from '../domain/stats'
import { initialData, loadData, saveData } from '../services/storage'

type Action =
  | { type: 'load'; data: AppData }
  | { type: 'upsertPerfume'; perfume: Perfume }
  | { type: 'patchPerfume'; id: string; patch: Partial<Perfume> }
  | { type: 'deletePerfume'; id: string }
  | { type: 'patch'; patch: Partial<AppData> }
  | { type: 'addLog'; log: WearLog }
  | { type: 'updateLog'; log: WearLog }
  | { type: 'deleteLog'; id: string }
  | { type: 'setWeather'; weather: Weather }
  | { type: 'setTodayPrefs'; prefs: Omit<DayContext, 'date' | 'weather'> }
  | { type: 'setSettings'; settings: AppSettings }

/** Gli spruzzi registrati nel diario scalano i ml stimati del flacone. */
function adjustMl(perfumes: Perfume[], perfumeId: string, sprayDelta: number): Perfume[] {
  return perfumes.map((p) =>
    p.id === perfumeId
      ? p.mlEstimated == null
        ? p
        : { ...p, mlEstimated: Math.max(0, Math.round((p.mlEstimated - sprayDelta * ML_PER_SPRAY) * 10) / 10) }
      : p,
  )
}

export function reducer(state: AppData, a: Action): AppData {
  switch (a.type) {
    case 'load':
      return a.data
    case 'upsertPerfume': {
      const exists = state.perfumes.some((p) => p.id === a.perfume.id)
      return {
        ...state,
        perfumes: exists
          ? state.perfumes.map((p) => (p.id === a.perfume.id ? a.perfume : p))
          : [...state.perfumes, a.perfume],
      }
    }
    case 'patchPerfume':
      return { ...state, perfumes: state.perfumes.map((p) => (p.id === a.id ? { ...p, ...a.patch } : p)) }
    case 'patch':
      return { ...state, ...a.patch }
    case 'deletePerfume':
      return {
        ...state,
        perfumes: state.perfumes.filter((p) => p.id !== a.id),
        logs: state.logs.filter((l) => l.perfumeId !== a.id),
      }
    case 'addLog':
      return {
        ...state,
        logs: [...state.logs, a.log],
        perfumes: adjustMl(state.perfumes, a.log.perfumeId, a.log.sprays),
      }
    case 'updateLog': {
      const old = state.logs.find((l) => l.id === a.log.id)
      if (!old) return state
      let perfumes = adjustMl(state.perfumes, old.perfumeId, -old.sprays)
      perfumes = adjustMl(perfumes, a.log.perfumeId, a.log.sprays)
      return { ...state, perfumes, logs: state.logs.map((l) => (l.id === a.log.id ? a.log : l)) }
    }
    case 'deleteLog': {
      const old = state.logs.find((l) => l.id === a.id)
      if (!old) return state
      return {
        ...state,
        logs: state.logs.filter((l) => l.id !== a.id),
        perfumes: adjustMl(state.perfumes, old.perfumeId, -old.sprays),
      }
    }
    case 'setWeather':
      return { ...state, lastWeather: a.weather }
    case 'setTodayPrefs':
      return { ...state, todayPrefs: a.prefs }
    case 'setSettings':
      return { ...state, settings: { ...state.settings, ...a.settings } }
  }
}

interface Store {
  data: AppData
  ready: boolean
  dispatch: (a: Action) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, initialData)
  const [ready, setReady] = useState(false)
  const loaded = useRef(false)

  useEffect(() => {
    loadData().then((d) => {
      dispatch({ type: 'load', data: d })
      loaded.current = true
      setReady(true)
    })
  }, [])

  useEffect(() => {
    if (loaded.current) void saveData(data)
  }, [data])

  return <Ctx.Provider value={{ data, ready, dispatch }}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fuori da StoreProvider')
  return s
}
