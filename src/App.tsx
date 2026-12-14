import { useEffect } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { StoreProvider, useStore } from './state/store'
import { CatalogJobProvider, useCatalogJob } from './state/catalogJob'
import { popBack } from './lib/back'
import { cx, Spinner } from './components/ui'
import TodayPage from './pages/TodayPage'
import CollectionPage from './pages/CollectionPage'
import PerfumeDetailPage from './pages/PerfumeDetailPage'
import PerfumeFormPage from './pages/PerfumeFormPage'
import DiscoverPage from './pages/DiscoverPage'
import CatalogPerfumePage from './pages/CatalogPerfumePage'
import ProfilePage from './pages/ProfilePage'
import WelcomePage from './pages/WelcomePage'

const TABS = [
  { to: '/', label: 'Oggi', icon: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { to: '/collezione', label: 'Collezione', icon: 'M9 3h6v3H9zM6 8h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z' },
  { to: '/scopri', label: 'Scopri', icon: 'M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z' },
  { to: '/profilo', label: 'Profilo', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
]
const TAB_ROOTS = TABS.map((t) => t.to)

function TabBar() {
  const { pathname } = useLocation()
  if (!TAB_ROOTS.includes(pathname)) return null
  return (
    <nav className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-5 pb-2">
      <div className="liquid-glass pointer-events-auto flex w-full max-w-sm justify-between rounded-[32px] p-1.5">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === '/'}
            replace
            className={({ isActive }) =>
              cx(
                'relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-[26px] py-2 text-[11.5px] font-medium transition-all duration-300',
                isActive ? 'bg-white/14 text-gold shadow-[inset_0_1px_0_rgb(255_255_255/0.2)]' : 'text-white/75',
              )
            }
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

/** Avanzamento della ricerca nel catalogo, visibile da ogni schermata. */
function JobPill() {
  const { job } = useCatalogJob()
  const nav = useNavigate()
  const { pathname } = useLocation()
  if (!job.running || pathname === '/collezione') return null
  const done = job.rows.filter((r) => r.outcome !== 'in_coda' && r.outcome !== 'in_corso').length
  return (
    <button onClick={() => nav('/collezione')} className="liquid-glass fixed inset-x-0 top-[calc(var(--safe-area-inset-top,0px)+0.5rem)] z-40 mx-auto flex w-fit items-center gap-2.5 rounded-full px-4 py-2.5 text-[15px] font-semibold">
      <Spinner className="h-4 w-4" />
      Cerco nel catalogo · {done}/{job.rows.length}
    </button>
  )
}

/** Tasto indietro di Android: chiude i pannelli, poi torna indietro, poi va alla prima schermata, poi mette l'app in secondo piano. */
function useAndroidBack() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      if (popBack()) return
      const isRoot = TAB_ROOTS.includes(window.location.hash.replace(/^#/, '') || '/')
      if (!isRoot) nav(-1)
      else if ((window.location.hash.replace(/^#/, '') || '/') !== '/') nav('/', { replace: true })
      else void CapApp.minimizeApp()
    })
    return () => {
      void sub.then((s) => s.remove())
    }
  }, [nav, pathname])
}

function Shell() {
  const { ready, data } = useStore()
  const accent = data.settings?.accent ?? 'ghiaccio'
  useAndroidBack()
  useEffect(() => {
    document.documentElement.dataset.accent = accent
  }, [accent])
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (!ready) return <div className="grid h-screen place-items-center text-[22px] font-semibold text-muted">Martucc Scent</div>
  const firstRun = !data.onboarded && data.perfumes.length === 0
  return (
    <>
      <JobPill />
      <main className="safe-top mx-auto max-w-lg px-5 pb-36">
        <Routes>
          <Route path="/benvenuto" element={<WelcomePage />} />
          <Route path="/" element={firstRun ? <Navigate to="/benvenuto" replace /> : <TodayPage />} />
          <Route path="/collezione" element={<CollectionPage />} />
          <Route path="/scopri" element={<DiscoverPage />} />
          <Route path="/profilo" element={<ProfilePage />} />
          <Route path="/catalogo/:slug" element={<CatalogPerfumePage />} />
          <Route path="/profumo/nuovo" element={<PerfumeFormPage />} />
          <Route path="/profumo/:id" element={<PerfumeDetailPage />} />
          <Route path="/profumo/:id/modifica" element={<PerfumeFormPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <CatalogJobProvider>
        <HashRouter>
          <Shell />
        </HashRouter>
      </CatalogJobProvider>
    </StoreProvider>
  )
}
