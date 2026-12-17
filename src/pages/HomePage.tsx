import { Link } from 'react-router'
import { dayOf, formatDayLong } from '../lib/days'
import { PageTitle, Upcoming } from '../ui/components'

export function HomePage() {
  return (
    <>
      <PageTitle subtitle={formatDayLong(dayOf())}>Ta routine du jour</PageTitle>
      <div className="space-y-4">
        <Upcoming>Tableau de bord : jeux faits et restants, série de jours, statistiques par jeu, titres non lus par sujet.</Upcoming>
        <Link to="/reglages" className="inline-block text-sm text-amber-400 hover:underline">
          Réglages
        </Link>
      </div>
    </>
  )
}
