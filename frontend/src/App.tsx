import { Suspense, lazy, useState, useEffect } from 'react'
import {
  Globe2,
  ShieldAlert,
  SatelliteDish,
  Rocket,
  BookOpen,
  LayoutDashboard,
  Sparkles,
  FlaskConical,
  Menu,
  X,
  LogIn,
  LogOut,
  Trophy,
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
import { ValidationPanel } from './components/ValidationPanel'
import { AuthModal } from './components/AuthModal'
import { getMe, logoutUser, trackProgress } from './api/client'
import { useFeaturedSatellites, useSelectSatellite } from './hooks/useSatellites'
import { useOrbitlyStore } from './store/orbitly'
import './index.css'

// Lazy-load the heavy 3D globe
const Globe3D = lazy(() => import('./components/Globe3D').then((m) => ({ default: m.Globe3D })))

// ──────────────────────────────────────────────────
// Background star particles
// ──────────────────────────────────────────────────
function StarField() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {Array.from({ length: 150 }).map((_, i) => (
        <div
          key={i}
          className="star"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            width: `${Math.random() * 2 + 1}px`,
            height: `${Math.random() * 2 + 1}px`,
            '--duration': `${Math.random() * 4 + 2}s`,
            '--delay': `${Math.random() * 4}s`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

// ──────────────────────────────────────────────────
// Grid overlay
// ──────────────────────────────────────────────────
function GridOverlay() {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 opacity-30"
      style={{
        backgroundImage: `
          linear-gradient(rgba(59,130,246,0.04) 1px, transparent 1px),
          linear-gradient(90deg, rgba(59,130,246,0.04) 1px, transparent 1px)
        `,
        backgroundSize: '60px 60px',
      }}
    />
  )
}

type ViewId =
  | 'explore'
  | 'conjunctions'
  | 'passes'
  | 'launches'
  | 'concepts'
  | 'dashboard'
  | 'assistant'
  | 'validation'

const MENU_ITEMS: Array<{
  id: ViewId
  label: string
  sublabel: string
  icon: typeof Globe2
  accent: string
}> = [
  { id: 'explore', label: '3D Orbit Map', sublabel: 'Live SGP4 Globe & Search', icon: Globe2, accent: 'text-cyan-400' },
  { id: 'conjunctions', label: 'Debris Radar', sublabel: 'Collision & Δv Screening', icon: ShieldAlert, accent: 'text-rose-400' },
  { id: 'passes', label: 'Disaster EO', sublabel: 'Climate & Crisis Passes', icon: SatelliteDish, accent: 'text-emerald-400' },
  { id: 'launches', label: 'Rocket Radar', sublabel: 'Live Launch Countdowns', icon: Rocket, accent: 'text-amber-400' },
  { id: 'concepts', label: 'Space Concepts', sublabel: 'ELI10 & College Physics', icon: BookOpen, accent: 'text-indigo-400' },
  { id: 'dashboard', label: 'My Dashboard', sublabel: 'Role-Based Telemetry', icon: LayoutDashboard, accent: 'text-purple-400' },
  { id: 'assistant', label: 'Ask ORBITLY AI', sublabel: 'Gemini Telemetry Chat', icon: Sparkles, accent: 'text-cyan-300' },
  { id: 'validation', label: 'Validation Suite', sublabel: 'Live SGP4 Accuracy', icon: FlaskConical, accent: 'text-emerald-300' },
]

// ──────────────────────────────────────────────────
// Navigation (Top bar + Side Menu)
// ──────────────────────────────────────────────────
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
    <nav className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-6 py-3.5 backdrop-blur-md bg-slate-950/80 border-b border-slate-800/60">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobile}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {/* Logo */}
          <div className="w-8 h-8 relative">
            <div className="absolute inset-0 bg-cyan-500/20 rounded-full animate-pulse-slow" />
            <svg viewBox="0 0 32 32" className="w-8 h-8 relative z-10">
              <circle cx="16" cy="16" r="6" fill="none" stroke="#06b6d4" strokeWidth="1.5" />
              <ellipse cx="16" cy="16" rx="14" ry="6" fill="none" stroke="#3b82f6" strokeWidth="1" opacity="0.5" />
              <circle cx="28" cy="12" r="2" fill="#38bdf8" />
            </svg>
          </div>
          <span className="text-white font-bold text-lg tracking-tight">ORBITLY</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 rounded-full">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-emerald-400 text-[11px] font-mono font-semibold">
              LIVE CelesTrak · SGP4 · Gemini AI
            </span>
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-white font-semibold">{user.username}</span>
                <span className="text-cyan-300 font-mono">{progress?.xp ?? 0} XP</span>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-semibold transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}
        </div>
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
    <div className="flex flex-col h-full justify-between p-4">
      <div>
        <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 px-3 mb-3">
          Mission Control Views
        </div>
        <div className="space-y-1.5">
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
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer border ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-white shadow-lg shadow-cyan-500/5'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-900/80 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? item.accent : 'text-slate-500'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[10px] text-slate-500 truncate">{item.sublabel}</div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-3">
        {user && progress ? (
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between text-white font-semibold">
              <span>@{user.username}</span>
              <span className="text-amber-300 font-mono">{progress.xp} XP</span>
            </div>
            <div className="text-slate-400 flex justify-between">
              <span>Satellites tracked</span>
              <span className="text-cyan-300 font-mono">{progress.satellites_tracked.length}</span>
            </div>
            <div className="text-slate-400 flex justify-between">
              <span>Debris screened</span>
              <span className="text-rose-300 font-mono">{progress.conjunctions_screened}</span>
            </div>
            <div className="text-slate-400 flex justify-between">
              <span>EO passes planned</span>
              <span className="text-emerald-300 font-mono">{progress.passes_planned}</span>
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              onCloseMobile()
              onOpenAuth()
            }}
            className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-cyan-300 font-medium transition cursor-pointer text-center"
          >
            Sign in to save progress
          </button>
        )}

        <div className="px-2 text-[11px] text-slate-500 font-mono space-y-1">
          <div>100% Real TLE Telemetry</div>
          <a href="/api/health" target="_blank" className="text-cyan-400/80 hover:text-cyan-300 block">
            /api/health · System Status ↗
          </a>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block fixed top-[61px] left-0 bottom-0 w-64 bg-slate-950/85 backdrop-blur-md border-r border-slate-800/70 z-40 overflow-y-auto">
        {list}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex pt-[61px]">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <aside className="relative w-72 max-w-[85vw] bg-slate-950 border-r border-slate-800 h-full overflow-y-auto z-50">
            {list}
          </aside>
        </div>
      )}
    </>
  )
}

// ──────────────────────────────────────────────────
// Hero section
// ──────────────────────────────────────────────────
function Hero() {
  return (
    <section className="relative min-h-[85vh] flex flex-col items-center justify-center px-6 pt-24 pb-12">
      {/* Data pipeline indicator */}
      <div className="flex items-center gap-2 mb-6">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full">
          <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
          <span className="text-emerald-400 text-xs font-mono font-semibold">
            LIVE CelesTrak GP Feed · SGP4 Propagated · AI Grounded
          </span>
        </div>
      </div>

      {/* Headline */}
      <h1 className="text-center font-extrabold mb-6" style={{ fontSize: 'clamp(2.5rem, 6.5vw, 5rem)', lineHeight: 1.05 }}>
        <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-300">
          Space Data.
        </span>
        <br />
        <span className="text-white">Understood by Everyone.</span>
      </h1>

      <p className="text-center text-slate-400 max-w-2xl mx-auto mb-10 text-base sm:text-lg font-light leading-relaxed">
        Live satellite tracking, upcoming rocket launch countdowns, dual-mode plain-English orbital concepts,
        and an intelligent conversational AI grounded in real telemetry.
      </p>

      {/* Search */}
      <div className="w-full max-w-2xl mx-auto mb-10">
        <SearchBar />
      </div>

      {/* Stats row */}
      <div className="mb-4">
        <StatsBar />
      </div>
    </section>
  )
}

// ──────────────────────────────────────────────────
// 3D Globe section + satellite panel
// ──────────────────────────────────────────────────
function GlobeSection() {
  const { selectedSatellite } = useOrbitlyStore()

  return (
    <section id="explore" className="relative py-12 px-6 scroll-mt-20">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10">
          <div className="text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-2">
            Interactive Earth Telemetry
          </div>
          <h2 className="text-white text-3xl font-extrabold mb-3">
            Live 3D Satellite Radar
          </h2>
          <p className="text-slate-400 text-sm max-w-xl mx-auto">
            Real orbital paths computed dynamically using SGP4 mathematical models and live CelesTrak TLE feeds
          </p>
        </div>

        {/* Globe + sidebar layout */}
        <div className="relative flex flex-col lg:flex-row gap-6 items-start">
          {/* Globe */}
          <div
            className="flex-1 relative rounded-3xl overflow-hidden border border-slate-800 shadow-2xl"
            style={{ height: '70vh', minHeight: '520px', width: '100%' }}
          >
            <div
              className="absolute inset-0 rounded-3xl"
              style={{
                background: 'radial-gradient(ellipse at center, #020c1b 0%, #000000 100%)',
              }}
            />
            <Suspense
              fallback={
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-10 h-10 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin mx-auto mb-3" />
                    <div className="text-slate-400 text-sm font-medium">Loading 3D space engine...</div>
                  </div>
                </div>
              }
            >
              <Globe3D />
            </Suspense>

            {/* Overlay labels */}
            <div className="absolute top-4 left-4 flex items-center gap-2 bg-slate-950/80 px-3 py-1.5 rounded-full border border-slate-800">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <span className="text-slate-300 text-xs font-mono font-medium">LIVE · SGP4 Propagated</span>
            </div>

            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none">
              <div className="text-slate-400 text-xs bg-slate-950/70 px-3 py-1 rounded-full border border-slate-800">
                Drag to rotate · Scroll to zoom · Click to inspect
              </div>
              {selectedSatellite && (
                <div className="text-amber-300 text-xs font-mono font-bold bg-slate-950/80 px-3 py-1 rounded-full border border-amber-500/30">
                  ◉ {selectedSatellite.satellite.name}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-96 flex flex-col gap-4">
            {selectedSatellite ? (
              <SatellitePanel />
            ) : (
              <div className="flex flex-col gap-4">
                {/* Quick guide */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 shadow-lg">
                  <div className="text-cyan-400 text-xs font-bold uppercase tracking-wider mb-3">
                    Mission Control Tips
                  </div>
                  <ul className="space-y-2.5 text-slate-300 text-xs">
                    <li className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-[10px]">1</span>
                      Search by satellite name, NORAD ID, or mission type
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-[10px]">2</span>
                      Click any satellite to project its real-time 3D orbit
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-[10px]">3</span>
                      Ask ORBITLY AI to break down its physical mission
                    </li>
                  </ul>
                </div>
                <FeaturedSatellites />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

// ──────────────────────────────────────────────────
// Data sources footer section
// ──────────────────────────────────────────────────
function DataSources() {
  return (
    <section className="py-20 px-6 border-t border-slate-800/80">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <div className="text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-2">
            Data Integrity & Scientific Sources
          </div>
          <h3 className="text-white text-2xl font-bold">100% Real Orbital Telemetry</h3>
          <p className="text-slate-400 text-xs mt-1">Grounded in authoritative space surveillance and flight logs</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { name: 'CelesTrak', desc: 'Two-Line Element sets updated multiple times daily', url: 'https://celestrak.org', badge: 'Primary TLE' },
            { name: 'SGP4 / SDP4', desc: 'Simplified General Perturbations orbital mechanics propagator', url: '#', badge: 'Astrodynamics' },
            { name: 'Google Gemini', desc: 'Synthesizes plain-English insights from raw numbers', url: 'https://aistudio.google.com', badge: 'AI Engine' },
            { name: 'NASA & ESA', desc: 'Space science, orbital debris tracking, and mission archives', url: 'https://nasa.gov', badge: 'Scientific Reference' },
            { name: 'US Space Command', desc: 'NORAD catalog identification and international tracking numbers', url: '#', badge: 'Catalog Standard' },
            { name: 'Three.js / WebGL', desc: 'GPU-accelerated realistic Earth and satellite trajectory rendering', url: 'https://threejs.org', badge: 'Visualization' },
          ].map((s) => (
            <div key={s.name} className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition">
              <div className="flex items-center justify-between mb-2">
                <span className="text-white font-medium text-sm">{s.name}</span>
                <span className="text-cyan-400/80 text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20">{s.badge}</span>
              </div>
              <p className="text-slate-400 text-xs leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ──────────────────────────────────────────────────
// Footer
// ──────────────────────────────────────────────────
function Footer() {
  return (
    <footer className="py-10 px-6 border-t border-slate-800/80 bg-slate-950/80">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="text-slate-400 text-xs font-mono">
          ORBITLY · Global Orbital Intelligence Platform · Real data, real physics, real orbits
        </div>
        <div className="flex items-center gap-6 text-slate-400 text-xs">
          <a href="/api/health" target="_blank" className="hover:text-cyan-400 transition-colors">
            System Health
          </a>
          <span className="text-slate-500">Built with FastAPI, Three.js & Tailwind</span>
        </div>
      </div>
    </footer>
  )
}

// ──────────────────────────────────────────────────
// App root
// ──────────────────────────────────────────────────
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
    <div className="relative min-h-screen bg-[#020408] text-slate-100 selection:bg-cyan-500 selection:text-slate-950">
      {/* Ambient effects */}
      <StarField />
      <GridOverlay />

      {/* Scan line */}
      <div className="scan-line" />

      {/* Ambient glow orbs */}
      <div className="fixed top-1/4 -right-32 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 -left-32 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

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

      {/* Main Content Area beside Side Menu */}
      <main className="relative z-10 lg:pl-64 pt-[61px] min-h-screen flex flex-col justify-between">
        <div className="py-6 space-y-8">
          {activeView === 'explore' && (
            <>
              <Hero />
              <GlobeSection />
              <DataSources />
            </>
          )}

          {activeView === 'conjunctions' && (
            <section className="max-w-7xl mx-auto px-6">
              <ConjunctionRadar
                selectedSatelliteId={selectedSatellite?.satellite.id}
                onSelectSatellite={handleSelectSatelliteFromConcept}
              />
            </section>
          )}

          {activeView === 'passes' && (
            <section className="max-w-7xl mx-auto px-6">
              <DisasterPassPlanner onSelectSatellite={handleSelectSatelliteFromConcept} />
            </section>
          )}

          {activeView === 'launches' && (
            <section className="max-w-7xl mx-auto px-6">
              <LaunchTracker />
            </section>
          )}

          {activeView === 'concepts' && (
            <section className="max-w-7xl mx-auto px-6">
              <ConceptVisualizer onSelectSatellite={handleSelectSatelliteFromConcept} />
            </section>
          )}

          {activeView === 'dashboard' && (
            <section className="max-w-7xl mx-auto px-6">
              <PersonalizedDashboard />
            </section>
          )}

          {activeView === 'assistant' && (
            <section className="max-w-7xl mx-auto px-6">
              <AskOrbitlyAssistant
                currentSatelliteId={selectedSatellite?.satellite.id}
                currentSatelliteName={selectedSatellite?.satellite.name}
              />
            </section>
          )}

          {activeView === 'validation' && (
            <section className="max-w-7xl mx-auto px-6">
              <ValidationPanel />
            </section>
          )}
        </div>

        <Footer />
      </main>
    </div>
  )
}
