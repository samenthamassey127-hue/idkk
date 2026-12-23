import { Suspense, lazy, useState, useEffect } from 'react'
import {
  Globe2,
  ShieldAlert,
  SatelliteDish,
  Rocket,
  BookOpen,
  LayoutDashboard,
  MessageSquare,
  FlaskConical,
  Sun,
  Menu,
  X,
  LogIn,
  LogOut,
  User,
} from 'lucide-react'
import { SearchBar } from './components/SearchBar'
import { SatellitePanel } from './components/SatellitePanel'
import { FeaturedSatellites } from './components/FeaturedSatellites'
import { StatsBar } from './components/StatsBar'
import { LaunchTracker } from './components/LaunchTracker'
import { ConceptVisualizer } from './components/ConceptVisualizer'
import { PersonalizedDashboard } from './components/PersonalizedDashboard'
import { AskOrbitlyAssistant } from './components/AskOrbitlyAssistant'
import { ConjunctionRadar } from './components/ConjunctionRadar'
import { DisasterPassPlanner } from './components/DisasterPassPlanner'
import { SolarDecayPanel } from './components/SolarDecayPanel'
import { ValidationPanel } from './components/ValidationPanel'
import { AuthModal } from './components/AuthModal'
import { getMe, logoutUser, trackProgress } from './api/client'
import { useFeaturedSatellites, useSelectSatellite } from './hooks/useSatellites'
import { useOrbitlyStore } from './store/orbitly'
import './index.css'

const Globe3D = lazy(() => import('./components/Globe3D').then((m) => ({ default: m.Globe3D })))

type ViewId =
  | 'explore'
  | 'conjunctions'
  | 'decay'
  | 'passes'
  | 'launches'
  | 'concepts'
  | 'dashboard'
  | 'assistant'
  | 'validation'

const MENU_ITEMS: Array<{
  id: ViewId
  label: string
  icon: typeof Globe2
}> = [
  { id: 'explore', label: '3D Orbit Map', icon: Globe2 },
  { id: 'conjunctions', label: 'Debris Radar', icon: ShieldAlert },
  { id: 'decay', label: 'Solar Decay ML', icon: Sun },
  { id: 'passes', label: 'Disaster EO', icon: SatelliteDish },
  { id: 'launches', label: 'Rocket Radar', icon: Rocket },
  { id: 'concepts', label: 'Space Concepts', icon: BookOpen },
  { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'Ask ORBITLY', icon: MessageSquare },
  { id: 'validation', label: 'Validation', icon: FlaskConical },
]

function Nav({
  mobileOpen,
  onToggleMobile,
  onOpenAuth,
}: {
  mobileOpen: boolean
  onToggleMobile: () => void
  onOpenAuth: () => void
}) {
  const { user, progress, authToken, clearAuth } = useOrbitlyStore()

  const handleLogout = async () => {
    if (authToken) {
      await logoutUser(authToken).catch(() => {})
    }
    clearAuth()
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 px-4 sm:px-6 bg-white/[0.03] backdrop-blur-xl border-b border-white/15 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobile}
          aria-label="Toggle navigation menu"
          className="lg:hidden p-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="w-6 h-6">
            <circle cx="16" cy="16" r="5" fill="none" stroke="#e4e4e7" strokeWidth="1.75" />
            <ellipse cx="16" cy="16" rx="13" ry="5.5" fill="none" stroke="#38bdf8" strokeWidth="1.25" opacity="0.85" />
            <circle cx="27.5" cy="13" r="2" fill="#38bdf8" />
          </svg>
          <span className="text-zinc-100 font-semibold text-sm tracking-wide">ORBITLY</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-zinc-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>CelesTrak GP · SGP4</span>
        </div>

        {user ? (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
              <User className="w-3.5 h-3.5 text-zinc-400" />
              <span className="text-zinc-100 font-medium">{user.username}</span>
              <span className="text-sky-400 font-mono tabular-nums">{progress?.xp ?? 0} XP</span>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-zinc-100 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign in
          </button>
        )}
      </div>
    </nav>
  )
}

function SideMenu({
  activeView,
  onSelect,
  mobileOpen,
  onCloseMobile,
  onOpenAuth,
}: {
  activeView: ViewId
  onSelect: (id: ViewId) => void
  mobileOpen: boolean
  onCloseMobile: () => void
  onOpenAuth: () => void
}) {
  const { user, progress } = useOrbitlyStore()

  const list = (
    <div className="flex flex-col h-full justify-between p-3">
      <div>
        <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 px-2.5 mb-2">
          Workspace
        </div>
        <div className="space-y-0.5">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon
            const active = activeView === item.id
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id)
                  onCloseMobile()
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-[13px] transition cursor-pointer ${
                  active
                    ? 'bg-white/10 text-white font-medium'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-400' : 'text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-6 pt-3 border-t border-white/10 space-y-2.5">
        {user && progress ? (
          <div className="bg-white/[0.03] border border-white/10 rounded-lg p-3 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between text-zinc-100 font-medium">
              <span>@{user.username}</span>
              <span className="text-sky-400 font-mono tabular-nums">{progress.xp} XP</span>
            </div>
            <div className="text-zinc-400 flex justify-between">
              <span>Satellites</span>
              <span className="text-zinc-200 font-mono tabular-nums">{progress.satellites_tracked.length}</span>
            </div>
            <div className="text-zinc-400 flex justify-between">
              <span>Screenings</span>
              <span className="text-zinc-200 font-mono tabular-nums">{progress.conjunctions_screened}</span>
            </div>
            <div className="text-zinc-400 flex justify-between">
              <span>EO Passes</span>
              <span className="text-zinc-200 font-mono tabular-nums">{progress.passes_planned}</span>
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              onCloseMobile()
              onOpenAuth()
            }}
            className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 font-medium transition cursor-pointer text-center"
          >
            Sign in to save progress
          </button>
        )}

        <a
          href="/api/health"
          target="_blank"
          className="block px-2 text-[11px] font-mono text-zinc-500 hover:text-zinc-300 transition"
        >
          System status ↗
        </a>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden lg:block fixed top-14 left-0 bottom-0 w-56 bg-white/[0.025] backdrop-blur-xl border-r border-white/12 z-40 overflow-y-auto">
        {list}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex pt-14">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <aside className="relative w-64 max-w-[85vw] bg-[#07090D]/95 backdrop-blur-xl border-r border-white/15 h-full overflow-y-auto z-50">
            {list}
          </aside>
        </div>
      )}
    </>
  )
}

function GlobeWorkspace() {
  const { selectedSatellite } = useOrbitlyStore()

  return (
    <section className="px-4 sm:px-6 max-w-[1440px] mx-auto space-y-4">
      {/* Compact top control bar: Search + Telemetry Stats */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="w-full xl:max-w-xl">
          <SearchBar />
        </div>
        <div className="overflow-x-auto">
          <StatsBar />
        </div>
      </div>

      {/* Main 3D Globe + Inspector */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div
          className="flex-1 relative rounded-xl overflow-hidden border border-white/10 bg-[#04060A]"
          style={{ height: '74vh', minHeight: '520px', width: '100%' }}
        >
          <Suspense
            fallback={
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-zinc-400 text-xs font-mono">Loading 3D globe...</div>
              </div>
            }
          >
            <Globe3D />
          </Suspense>

          <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#07090D]/85 px-2.5 py-1 rounded-md border border-white/10">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
            <span className="text-zinc-300 text-[11px] font-mono">SGP4 Live</span>
          </div>

          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <div className="text-zinc-400 text-[11px] bg-[#07090D]/80 px-2.5 py-1 rounded-md border border-white/10">
              Drag to rotate · Scroll to zoom · Click object to inspect
            </div>
            {selectedSatellite && (
              <div className="text-amber-300 text-[11px] font-mono font-medium bg-[#07090D]/90 px-2.5 py-1 rounded-md border border-amber-500/30">
                {selectedSatellite.satellite.name}
              </div>
            )}
          </div>
        </div>

        <div className="w-full lg:w-96 flex flex-col gap-4">
          {selectedSatellite ? (
            <SatellitePanel />
          ) : (
            <FeaturedSatellites />
          )}
        </div>
      </div>
    </section>
  )
}

export default function App() {
  useFeaturedSatellites()
  const { selectSatellite } = useSelectSatellite()
  const { selectedSatellite, authToken, setAuth, setProgress, clearAuth } = useOrbitlyStore()
  const [activeView, setActiveView] = useState<ViewId>('explore')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => {
    if (!authToken) return
    getMe(authToken)
      .then((res) => setAuth(authToken, res.user, res.progress))
      .catch(() => clearAuth())
  }, [])

  useEffect(() => {
    if (authToken && selectedSatellite?.satellite.id) {
      trackProgress(authToken, 'satellite_viewed', selectedSatellite.satellite.id)
        .then((res) => setProgress(res.progress))
        .catch(() => {})
    }
  }, [selectedSatellite?.satellite.id])

  const handleSelectView = (view: ViewId) => {
    setActiveView(view)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSelectSatelliteFromConcept = (noradId: string) => {
    selectSatellite(noradId)
    setActiveView('explore')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-[#07090D] text-zinc-100 selection:bg-sky-500 selection:text-zinc-950">
      <Nav
        mobileOpen={mobileOpen}
        onToggleMobile={() => setMobileOpen((o) => !o)}
        onOpenAuth={() => setAuthOpen(true)}
      />
      <SideMenu
        activeView={activeView}
        onSelect={handleSelectView}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenAuth={() => setAuthOpen(true)}
      />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      <main className="lg:pl-56 pt-14 min-h-screen flex flex-col justify-between">
        <div className="py-5">
          {activeView === 'explore' && <GlobeWorkspace />}

          {activeView === 'conjunctions' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <ConjunctionRadar
                selectedSatelliteId={selectedSatellite?.satellite.id}
                onSelectSatellite={handleSelectSatelliteFromConcept}
              />
            </section>
          )}

          {activeView === 'decay' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <SolarDecayPanel selectedSatelliteId={selectedSatellite?.satellite.id} />
            </section>
          )}

          {activeView === 'passes' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <DisasterPassPlanner onSelectSatellite={handleSelectSatelliteFromConcept} />
            </section>
          )}

          {activeView === 'launches' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <LaunchTracker />
            </section>
          )}

          {activeView === 'concepts' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <ConceptVisualizer onSelectSatellite={handleSelectSatelliteFromConcept} />
            </section>
          )}

          {activeView === 'dashboard' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <PersonalizedDashboard />
            </section>
          )}

          {activeView === 'assistant' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <AskOrbitlyAssistant
                currentSatelliteId={selectedSatellite?.satellite.id}
                currentSatelliteName={selectedSatellite?.satellite.name}
              />
            </section>
          )}

          {activeView === 'validation' && (
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6">
              <ValidationPanel />
            </section>
          )}
        </div>

        <footer className="py-4 px-6 border-t border-white/10 text-[11px] font-mono text-zinc-500 flex flex-wrap items-center justify-between gap-2">
          <span>ORBITLY · Orbital Operations &amp; Earth Observation</span>
          <span>CelesTrak GP · SGP4 · NOAA/Resource</span>
        </footer>
      </main>
    </div>
  )
}
