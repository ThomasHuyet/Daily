import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { markPlayed } from '../games/plays'
import type { Day } from '../lib/days'
import { Card } from '../ui/components'
import { dailys } from './dailys'
import { OpenGamesButton } from './OpenGamesButton'

/** En tête de la page Jeux : l'avancée du jour et tous les jeux restants en un appui. */
export function DailysCard({ today, games, plays }: { today: Day; games: readonly Game[]; plays: readonly Play[] }) {
  if (games.length === 0) return null
  const { gamesDone, gamesTotal, remaining, ratio } = dailys(games, plays, today)
  const done = remaining.length === 0
  const percent = Math.round(ratio * 100)

  return (
    <Card tone={done ? undefined : 'yellow'} done={done}>
      <h2 className="text-2xl font-extrabold tracking-tight">{done ? 'Tous les jeux sont faits. À demain !' : 'Tes jeux du jour'}</h2>
      <div
        className="mt-3 h-3 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Jeux du jour faits"
        aria-valuetext={`${gamesDone} sur ${gamesTotal}`}
      >
        <span className={`block h-full rounded-full transition-[width] ${done ? 'bg-mint' : 'bg-accent'}`} style={{ width: `${percent}%` }} />
      </div>
      {/* Même règle que dans la liste : un jeu ouvert passe en « fait ». */}
      <OpenGamesButton remaining={remaining} total={gamesTotal} onOpened={(game) => void markPlayed(db, game.id, today)} />
    </Card>
  )
}
