import { NavLink, Route, Routes } from 'react-router'
import { GamesPage } from './pages/GamesPage'
import { HomePage } from './pages/HomePage'
import { NewsPage } from './pages/NewsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SettingsPage } from './pages/SettingsPage'

/** Les trois pages de la spec V1, dans l'ordre de la barre de navigation. */
export const tabs = [
  { to: '/', label: 'Accueil' },
  { to: '/jeux', label: 'Jeux' },
  { to: '/news', label: 'News' },
] as const

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex-1 rounded-lg px-4 py-3 text-center text-sm font-medium sm:flex-none sm:text-left ${
    isActive ? 'text-amber-400 sm:bg-slate-800' : 'text-slate-400 hover:text-slate-200'
  }`

export function App() {
  return (
    <div className="sm:flex">
      {/* Navigation : en bas sur téléphone (à portée de pouce), sur le côté sur PC. */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-800 bg-slate-900/95 backdrop-blur sm:sticky sm:top-0 sm:h-screen sm:w-48 sm:shrink-0 sm:border-t-0 sm:border-r sm:p-4"
      >
        <span className="mb-6 hidden px-4 text-lg font-bold sm:block">Daily</span>
        <div className="flex sm:flex-col sm:gap-1">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className={tabClass}>
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-24 sm:pb-12">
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
