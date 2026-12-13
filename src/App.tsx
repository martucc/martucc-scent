import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useStore } from './state/store'
import { cx } from './components/ui'
import TodayPage from './pages/TodayPage'
import CollectionPage from './pages/CollectionPage'
import PerfumeDetailPage from './pages/PerfumeDetailPage'
import PerfumeFormPage from './pages/PerfumeFormPage'
import DiaryPage from './pages/DiaryPage'
import StatsPage from './pages/StatsPage'
import DiscoverPage from './pages/DiscoverPage'
import CatalogPage from './pages/CatalogPage'

const TABS = [
  { to: '/', label: 'Oggi', icon: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { to: '/collezione', label: 'Collezione', icon: 'M9 3h6v3H9zM6 8h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z' },
  { to: '/scopri', label: 'Scopri', icon: 'M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z' },
  { to: '/diario', label: 'Diario', icon: 'M6 3h10a2 2 0 0 1 2 2v16l-4-2-4 2-4-2V5a2 2 0 0 1 2-2zM9 8h6M9 12h6' },
  { to: '/statistiche', label: 'Statistiche', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
]

function TabBar() {
  const { pathname } = useLocation()
  if (pathname.startsWith('/profumo')) return null
  return (
    <nav className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-2">
      <div className="liquid-glass pointer-events-auto flex w-full max-w-md justify-between rounded-[32px] p-1.5">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === '/'}
            className={({ isActive }) =>
              cx(
                'relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-[26px] py-2 text-[11px] font-medium transition-all duration-300',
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

function Shell() {
  const { ready, data } = useStore()
  const accent = data.settings?.accent ?? 'ghiaccio'
  useEffect(() => {
    document.documentElement.dataset.accent = accent
  }, [accent])
  if (!ready) return <div className="grid h-screen place-items-center text-[22px] font-semibold text-muted">Martucc Scent</div>
  return (
    <>
      <main className="safe-top mx-auto max-w-lg px-5 pb-36">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/collezione" element={<CollectionPage />} />
          <Route path="/scopri" element={<DiscoverPage />} />
          <Route path="/catalogo" element={<CatalogPage />} />
          <Route path="/diario" element={<DiaryPage />} />
          <Route path="/statistiche" element={<StatsPage />} />
          <Route path="/profumo/nuovo" element={<PerfumeFormPage />} />
          <Route path="/profumo/:id" element={<PerfumeDetailPage />} />
          <Route path="/profumo/:id/modifica" element={<PerfumeFormPage />} />
        </Routes>
      </main>
      <TabBar />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </StoreProvider>
  )
}
