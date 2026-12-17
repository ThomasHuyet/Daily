import { Link, NavLink, Route, Routes } from 'react-router'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { NewsPage } from './pages/NewsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SettingsPage } from './pages/SettingsPage'
import { Icon } from './ui/components'

/** Les trois pages, dans l'ordre de la barre de navigation. */
export const tabs = [
  { to: '/', label: 'Accueil', icon: 'home' },
  { to: '/jeux', label: 'Jeux', icon: 'games' },
  { to: '/news', label: 'News', icon: 'news' },
] as const

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-2 text-xs font-bold sm:flex-none sm:flex-row sm:justify-start sm:gap-3 sm:text-sm ${
    isActive ? 'text-accent-ink sm:bg-surface-2' : 'text-muted hover:text-fg'
  }`

export function App() {
  return (
    <div className="sm:flex">
      {/* Navigation : en bas sur téléphone (à portée de pouce), sur le côté sur PC. */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:sticky sm:top-0 sm:flex sm:h-screen sm:w-52 sm:shrink-0 sm:flex-col sm:border-t-0 sm:border-r sm:p-4"
      >
        <Link to="/" className="mb-6 hidden px-3 text-2xl font-bold tracking-tight sm:block">
          Daily
        </Link>
        <div className="flex sm:flex-col sm:gap-1">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className={tabClass}>
              <Icon name={tab.icon} size={22} />
              {tab.label}
            </NavLink>
          ))}
        </div>
        <NavLink to="/reglages" className={({ isActive }) => `${tabClass({ isActive })} mt-auto hidden sm:flex`}>
          <Icon name="gear" size={22} />
          Réglages
        </NavLink>
      </nav>

      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-28 sm:pt-10 sm:pb-12">
        {/* Sur téléphone, les Réglages s'ouvrent par l'icône en haut à droite. */}
        <Link
          to="/reglages"
          aria-label="Réglages"
          className="float-right ml-3 flex size-11 items-center justify-center rounded-xl bg-surface text-fg hover:text-accent-ink sm:hidden"
        >
          <Icon name="gear" />
        </Link>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="jeux" element={<GamesPage />} />
          <Route path="news" element={<NewsPage />} />
          <Route path="reglages" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </div>
  )
}
