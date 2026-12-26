import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { gameStats } from '../games/stats'
import { dayOf, formatDayLong, type Day } from '../lib/days'
import { useToday } from '../lib/useToday'
import { matchesKeywords, useGames, useTopicSettings } from '../settings/settings'
import { markPlayed } from '../games/plays'
import { dailys, openGames, openLabel } from '../home/dailys'
import { lastDayHeadlines, topicsReadOn } from '../news/store'
import { useEdition } from '../news/useEdition'
import { TodayCard } from '../today/TodayCard'
import { Card, GameMark, Icon, PageTitle, Streak, ui } from '../ui/components'

/** Page Aujourd'hui : les news d'abord, puis la carte du jour et les jeux. */
export function HomePage() {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.toArray(), [])
  const games = useGames()
  if (!plays || !games) return null

  return (
    <>
      <PageTitle subtitle={formatDayLong(dayOf())}>Aujourd’hui</PageTitle>
      <div className="space-y-3">
        <UnreadNews />
        <TodayCard today={today} />
        <DailysCard today={today} games={games} plays={plays} />
      </div>
    </>
  )
}

/** Bloc « Daily's » : les jeux du jour en un appui, et les sujets de news lus. */
function DailysCard({ today, games, plays }: { today: Day; games: readonly Game[]; plays: readonly Play[] }) {
  // Prépare l'édition du jour dès cette page, pour la carte « News non lues » (une fois par jour).
  useEdition(today)
  const topicsRead = useLiveQuery(() => topicsReadOn(db, today), [today])
  const [blocked, setBlocked] = useState(false)
  if (topicsRead === undefined) return null

  const { gamesDone, gamesTotal, remaining, ratio } = dailys(games, plays, today)
  const done = remaining.length === 0
  const gamesSummary = `${gamesDone}/${gamesTotal} jeux`
  const newsSummary = topicsRead === 0 ? 'Pas encore de news lues' : `${topicsRead} sujet${topicsRead > 1 ? 's' : ''} lu${topicsRead > 1 ? 's' : ''} aujourd’hui`
  const percent = Math.round(ratio * 100)

  function openAll() {
    const opened = openGames(remaining)
    setBlocked(opened.length < remaining.length)
    for (const game of opened) void markPlayed(db, game.id, today)
  }

  return (
    <Card done={done}>
      <h2 className="text-2xl font-extrabold tracking-tight">Tes jeux du jour</h2>
      <p className="text-sm font-medium text-muted">
        {gamesSummary}. {newsSummary}.
      </p>
      <div
        className="mt-3 h-3 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Jeux du jour faits"
        aria-valuetext={gamesSummary}
      >
        <span className={`block h-full rounded-full transition-[width] ${done ? 'bg-mint' : 'bg-accent'}`} style={{ width: `${percent}%` }} />
      </div>

      {done ? (
        <DayDone today={today} games={games} plays={plays} />
      ) : (
        <>
          {/* Même règle que sur la page Jeux : un jeu ouvert passe en « fait ». */}
          <button type="button" onClick={openAll} className={`mt-4 w-full ${ui.primary}`}>
            {openLabel(remaining.length, gamesTotal)}
            <Icon name="arrow" size={18} />
          </button>
          {blocked && (
            <p role="status" className="mt-3 text-sm text-fg-soft">
              Ton navigateur a bloqué {remaining.length} jeu{remaining.length > 1 ? 'x' : ''}. Autorise les pop-ups pour Daily, ou appuie encore pour ouvrir le suivant.
            </p>
          )}
        </>
      )}
    </Card>
  )
}

/** Fin de journée : un message et la série de chaque jeu. */
function DayDone({ today, games, plays }: { today: Day; games: readonly Game[]; plays: readonly Play[] }) {
  return (
    <>
      <p className="mt-3 font-semibold text-mint">{games.length === 0 ? 'Ajoute des jeux depuis la page Jeux pour lancer ta journée.' : 'Journée bouclée : tous les jeux sont faits. À demain !'}</p>
      {games.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Séries par jeu">
          {games.map((game, i) => (
            <li key={game.id} className="flex items-center gap-2 rounded-xl bg-surface-2 py-1 pr-3 pl-1">
              <GameMark name={game.name} index={i} />
              <span className="text-sm font-medium">{game.name}</span>
              <Streak days={gameStats(plays, game.id, today).streaks.current} label={`Série de ${game.name}`} />
            </li>
          ))}
        </ul>
      )}
    </>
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
    <Card tone="yellow">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight">News non lues</h2>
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
