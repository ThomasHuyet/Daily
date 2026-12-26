import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { completeDays, gameStats, monthDays, streaks, type GameStats } from '../games/stats'
import { GUESS_GAME, guessPlays } from '../guess/puzzle'
import { foundGames } from '../guess/store'
import { formatDayLong, dayOf, type Day } from '../lib/days'
import { useToday } from '../lib/useToday'
import { profileName } from '../news/profiles'
import { ORDER_GAME, orderPlays } from '../order/levels'
import { perfectGames } from '../order/store'
import { useFavorites, useGames, useProfile } from '../settings/settings'
import { Card, GameMark, Icon, PageTitle, Streak, ui } from '../ui/components'
import { DismissedCard } from '../ui/DismissedCard'

/** Favoris montrés ici ; la liste entière est dans l'onglet « Favoris » de la page News. */
const FAVORITES_SHOWN = 3

/** Page Moi (spec V3) : ce qui est à l'utilisateur, calendrier, favoris, statistiques et réglages. */
export function MePage() {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.toArray(), [])
  const dayLists = useLiveQuery(() => db.days.toArray(), [])
  const games = useGames()
  if (!plays || !dayLists || !games) return null

  const complete = completeDays(plays, dayLists)
  const routine = streaks(complete, today)

  return (
    <>
      <PageTitle
        action={
          <Link to="/reglages" className={ui.primary}>
            <Icon name="gear" size={20} />
            Réglages
          </Link>
        }
      >
        Moi
      </PageTitle>
      <div className="space-y-3">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl font-extrabold tracking-tight">Calendrier</h2>
            {/* Série globale, en petit : jours d'affilée où tous les jeux de la liste du jour ont été ouverts. */}
            <span className="flex items-center gap-2 text-sm text-muted">
              Tous les jeux <Streak days={routine.current} label="Série globale" />
              <span>(record {routine.best} j)</span>
            </span>
          </div>
          <MonthCalendar today={today} complete={complete} plays={plays} />
        </Card>

        <ProfileCard />
        <FavoritesCard />
        <DismissedCard />

        <section aria-labelledby="stats-title" className="space-y-3">
          <h2 id="stats-title" className="px-1 pt-3 text-2xl font-extrabold tracking-tight">
            Tes jeux
          </h2>
          {games.length === 0 && <p className="px-1 text-muted">Ajoute des jeux depuis la page Jeux pour voir tes statistiques.</p>}
          <HouseStatsCard game={ORDER_GAME} index={3} plays={orderPlays(plays)} today={today} wins={{ label: 'Sans faute', value: perfectGames(plays) }} />
          <HouseStatsCard game={GUESS_GAME} index={2} plays={guessPlays(plays)} today={today} wins={{ label: 'Trouvés', value: foundGames(plays) }} />
          {games.map((game, i) => (
            <GameStatsCard key={game.id} game={game} index={i} stats={gameStats(plays, game.id, today)} />
          ))}
        </section>
      </div>
    </>
  )
}

/** Profil actif, avec l'accès au choix. */
function ProfileCard() {
  const profile = useProfile()
  if (!profile) return null
  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Mon profil</h2>
          <p className="mt-1">{profileName(profile)}</p>
        </div>
        <Link to="/news?vue=themes&regler=themes" className={`${ui.secondary} shrink-0`}>
          Changer
        </Link>
      </div>
    </Card>
  )
}

/** Derniers articles mis en favori. */
function FavoritesCard() {
  const favorites = useFavorites()
  if (!favorites) return null
  return (
    <Card tone="sky">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight">Tes favoris</h2>
        {favorites.length > FAVORITES_SHOWN && (
          <Link to="/news?onglet=favoris" className={ui.link}>
            Voir les {favorites.length}
          </Link>
        )}
      </div>
      {favorites.length === 0 ? (
        <p className="mt-1">Touche l’étoile d’un titre dans News pour le garder ici.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {favorites.slice(0, FAVORITES_SHOWN).map((f) => (
            <li key={f.link}>
              <a href={f.link} target="_blank" rel="noopener noreferrer" className="block rounded-lg py-2 hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none">
                <span className="block font-semibold">{f.title}</span>
                <span className="block text-sm">
                  {f.source}, {formatDayLong(dayOf(new Date(f.publishedAt)))}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Stat({ label, value, unit }: { label: string; value: number | string; unit?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-bold">
        {value}
        {unit && <span className="text-sm font-normal text-muted"> {unit}</span>}
      </p>
    </div>
  )
}

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

/** Calendrier du mois : plein = tous les jeux ouverts, contour = au moins un. */
function MonthCalendar({ today, complete, plays }: { today: Day; complete: Set<Day>; plays: readonly Play[] }) {
  const days = monthDays(today)
  const partial = new Set(plays.map((p) => p.day))
  const first = days[0] ?? today
  // Lundi = 0 … dimanche = 6. Le jour de la semaine se calcule en UTC, comme dans lib/days.
  const offset = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T00:00:00Z`))

  return (
    <div className="mt-4">
      <p className="mb-2 text-sm font-medium text-muted first-letter:uppercase">{month}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-xs" role="grid" aria-label={`Calendrier de ${month}`}>
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="text-muted" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`vide-${i}`} />
        ))}
        {days.map((day) => {
          const full = complete.has(day)
          const some = !full && partial.has(day)
          const label = `${Number(day.slice(8))} : ${full ? 'tous les jeux' : some ? 'une partie des jeux' : 'aucun jeu'}`
          return (
            <span
              key={day}
              aria-label={label}
              title={label}
              className={`rounded-lg py-1.5 ${full ? 'bg-accent font-bold text-on-accent' : some ? 'border border-accent/60 text-fg' : 'text-muted'} ${day === today ? 'ring-2 ring-fg' : ''}`}
            >
              {Number(day.slice(8))}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** Jeu maison : montré dès la première partie. `plays` : ses parties, tous niveaux confondus. */
function HouseStatsCard({ game, index, plays, today, wins }: { game: { id: string; name: string }; index: number; plays: readonly Play[]; today: Day; wins: { label: string; value: number } }) {
  const stats = gameStats(plays, game.id, today)
  if (stats.daysPlayed === 0) return null
  return (
    <Card>
      <div className="flex items-center gap-3">
        <GameMark name={game.name} index={index} />
        <h3 className="flex-1 font-bold">{game.name}</h3>
        <Streak days={stats.streaks.current} label={`Série de ${game.name}`} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Stat label="Jours joués" value={stats.daysPlayed} />
        <Stat label={wins.label} value={wins.value} />
        <Stat label="Meilleure série" value={stats.streaks.best} unit="j" />
      </div>
    </Card>
  )
}

function GameStatsCard({ game, index, stats }: { game: Game; index: number; stats: GameStats }) {
  const scores = stats.scores
  return (
    <Card>
      <div className="flex items-center gap-3">
        <GameMark name={game.name} index={index} />
        <h3 className="flex-1 font-bold">{game.name}</h3>
        <Streak days={stats.streaks.current} label={`Série de ${game.name}`} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Stat label="Jours joués" value={stats.daysPlayed} />
        <Stat label="Série" value={stats.streaks.current} unit="j" />
        <Stat label="Meilleure" value={stats.streaks.best} unit="j" />
      </div>
      {scores && (
        <div className="mt-3">
          <p className="text-sm text-muted">
            Moyenne : {scores.average === null ? '—' : `${scores.average.toFixed(1).replace('.', ',')} ${scores.max === null ? 'coups' : 'essais'}`} · {scores.count} résultat
            {scores.count > 1 ? 's' : ''} collé{scores.count > 1 ? 's' : ''}
          </p>
          {scores.max !== null && (
            <Distribution values={[...scores.distribution, scores.lost]} labels={[...scores.distribution.map((_, i) => String(i + 1)), 'X']} />
          )}
        </div>
      )}
    </Card>
  )
}

/** Répartition des scores : une barre par nombre d'essais, puis les parties perdues. */
function Distribution({ values, labels }: { values: number[]; labels: string[] }) {
  const top = Math.max(1, ...values)
  return (
    <ul className="mt-2 space-y-1 text-xs">
      {values.map((value, i) => (
        <li key={labels[i]} className="flex items-center gap-2">
          <span className="w-3 text-right text-muted">{labels[i]}</span>
          <span className="h-4 rounded bg-accent/70" style={{ width: `${Math.max(4, (value / top) * 100)}%` }} aria-hidden="true" />
          <span className="text-fg-soft">{value}</span>
        </li>
      ))}
    </ul>
  )
}
