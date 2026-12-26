import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { MePage } from './pages/MePage'
import { NewsPage } from './pages/NewsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SettingsPage } from './pages/SettingsPage'
import { WelcomePage } from './pages/WelcomePage'
import { Icon } from './ui/components'
import { DismissProvider } from './ui/DismissProvider'

/** Les quatre pages (spec V3), dans l'ordre de la barre de navigation. */
export const tabs = [
  { to: '/', label: 'Aujourd’hui', icon: 'today' },
  { to: '/news', label: 'News', icon: 'news' },
  { to: '/jeux', label: 'Jeux', icon: 'games' },
  { to: '/moi', label: 'Moi', icon: 'me' },
] as const

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `group flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-xs font-semibold sm:flex-none sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-lg ${
    isActive ? 'text-fg sm:bg-surface' : 'text-muted hover:text-fg'
  }`

export function App() {
  // Aujourd'hui prend toute la largeur sur PC : la carte ouverte à gauche, le reste du paquet à droite.
  const wide = useLocation().pathname === '/'
  return (
    <div className="sm:flex">
      {/* Navigation : en bas sur téléphone (à portée de pouce), sur le côté sur PC. */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-10 bg-bg/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:sticky sm:top-0 sm:flex sm:h-screen sm:w-52 sm:shrink-0 sm:flex-col sm:p-4 sm:pt-8"
      >
        <Link to="/" className="mb-6 hidden px-4 text-3xl font-extrabold tracking-tight sm:block">
          Picore
        </Link>
        <div className="flex sm:flex-col sm:gap-1">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className={tabClass}>
              {/* Sur téléphone, la page ouverte se voit à la pastille derrière l'icône. */}
              <span className="rounded-2xl px-4 py-1 group-aria-[current=page]:bg-surface sm:p-0 sm:group-aria-[current=page]:bg-transparent">
                <Icon name={tab.icon} size={24} />
              </span>
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <main className={`mx-auto w-full min-w-0 px-4 ${wide ? 'max-w-2xl pt-4 pb-24 sm:pt-8 sm:pb-8 lg:max-w-7xl lg:pr-8' : 'max-w-2xl pt-6 pb-28 sm:pt-10 sm:pb-12'}`}>
        <DismissProvider>
          <Routes>
            <Route index element={<HomePage />} />
            <Route path="jeux" element={<GamesPage />} />
            <Route path="news" element={<NewsPage />} />
            <Route path="moi" element={<MePage />} />
            <Route path="reglages" element={<SettingsPage />} />
            <Route path="bienvenue" element={<WelcomePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </DismissProvider>
      </main>
    </div>
  )
}
