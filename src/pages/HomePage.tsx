import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { completeDays, gameStats, monthDays, streaks, type GameStats } from '../games/stats'
import { dayOf, formatDayLong, type Day } from '../lib/days'
import { useToday } from '../lib/useToday'
import { matchesKeywords, useGames, useTopicSettings } from '../settings/settings'
import { lastDayHeadlines } from '../news/store'
import { Card, GameMark, PageTitle, Streak, ui } from '../ui/components'

export function HomePage() {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.toArray(), [])
  const games = useGames()
  if (!plays || !games) return null

  const todayIds = new Set(plays.filter((p) => p.day === today).map((p) => p.gameId))
  const remaining = games.filter((g) => !todayIds.has(g.id))
  const complete = completeDays(plays, games.map((g) => g.id))
  const routine = streaks(complete, today)

  return (
    <>
      <PageTitle subtitle={formatDayLong(dayOf())}>Daily</PageTitle>
      <div className="space-y-4">
        <Card>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg font-bold">Jeux du jour</h2>
            <span className="text-sm font-medium text-muted">
              {games.length - remaining.length}/{games.length} faits
            </span>
          </div>
          <Progress done={games.length - remaining.length} total={games.length} />
          <p className="mt-3 text-sm text-fg-soft">
            {remaining.length === 0 ? 'Tous les jeux sont faits. Bravo !' : `Restants : ${remaining.map((g) => g.name).join(', ')}.`}
          </p>
          <Link to="/jeux" className={`mt-3 w-full ${ui.primary}`}>
            {remaining.length === 0 ? 'Voir les jeux' : 'Ouvrir les jeux'}
          </Link>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold">Calendrier</h2>
            {/* Série globale, en petit : jours d'affilée où tous les jeux ont été ouverts. */}
            <span className="flex items-center gap-2 text-sm text-muted">
              Tous les jeux <Streak days={routine.current} label="Série globale" />
              <span className="text-xs">(record {routine.best} j)</span>
            </span>
          </div>
          <MonthCalendar today={today} complete={complete} plays={plays} />
        </Card>

        <section aria-labelledby="stats-title" className="space-y-3">
          <h2 id="stats-title" className="pt-2 text-lg font-bold">
            Statistiques par jeu
          </h2>
          {games.map((game, i) => (
            <GameStatsCard key={game.id} game={game} index={i} stats={gameStats(plays, game.id, today)} />
          ))}
        </section>

        <UnreadNews />
      </div>
    </>
  )
}

/** Barre de progression en segments, un par jeu. */
function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="mt-3 flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Jeux faits aujourd’hui">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2.5 flex-1 rounded-full ${i < done ? 'bg-accent' : 'bg-line'}`} />
      ))}
    </div>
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

/** Titres non lus des dernières 24 h, par sujet. */
function UnreadNews() {
  const all = useLiveQuery(async () => (await lastDayHeadlines(db)).filter((h) => !h.read), [])
  const topics = useTopicSettings()
  if (!all || !topics) return null
  const followed = topics.filter((t) => t.followed)
  const unread = all.filter((h) => followed.some((t) => t.id === h.topic && matchesKeywords(`${h.title} ${h.summary}`, t.keywords)))
  const byTopic = followed.map((t) => ({ ...t, count: unread.filter((h) => h.topic === t.id).length }))
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">News non lues</h2>
        <Link to="/news" className={ui.link}>
          Lire les news
        </Link>
      </div>
      {unread.length === 0 ? (
        <p className="mt-1 text-sm text-muted">Rien de nouveau, ou l’édition du jour n’est pas encore chargée.</p>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {byTopic.map((t) => (
            <li key={t.id}>
              <Link to={`/news?onglet=${t.id}`} className="flex min-h-11 items-center justify-between rounded-xl bg-surface-2 px-3 py-2 hover:bg-line">
                <span className="text-fg-soft">{t.name}</span>
                <span className="font-semibold">{t.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
