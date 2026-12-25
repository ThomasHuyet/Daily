import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { markPlayed, saveResult, sortGames, unmarkPlayed } from '../games/plays'
import { MAX_RESULT_LENGTH } from '../games/result'
import { streaks } from '../games/stats'
import { useToday } from '../lib/useToday'
import { useGames } from '../settings/settings'
import { GamesEditor } from '../ui/GamesEditor'
import { Card, GameMark, Icon, PageTitle, Streak, ui } from '../ui/components'

export function GamesPage() {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.toArray(), [])
  const list = useGames()
  const [editing, setEditing] = useState(false)
  if (!plays || !list) return null

  const todayPlays = plays.filter((p) => p.day === today)
  const byGame = new Map(todayPlays.map((play) => [play.gameId, play]))
  const games = sortGames(list, todayPlays)
  const done = list.filter((g) => byGame.has(g.id)).length
  const streakOf = (id: string) => streaks(plays.filter((p) => p.gameId === id).map((p) => p.day), today).current

  return (
    <>
      <PageTitle
        subtitle={editing ? 'Ta liste de jeux' : `${done} sur ${list.length} faits aujourd’hui`}
        action={
          <button type="button" className={ui.secondary} onClick={() => setEditing(!editing)} aria-pressed={editing}>
            <Icon name={editing ? 'check' : 'edit'} size={18} />
            {editing ? 'Terminé' : 'Modifier'}
          </button>
        }
      >
        Jeux
      </PageTitle>
      {editing ? (
        <GamesEditor />
      ) : (
        <>
          <ul className="space-y-2">
            {games.map((game) => (
              <li key={game.id}>
                <GameCard game={game} index={list.indexOf(game)} play={byGame.get(game.id)} streak={streakOf(game.id)} today={today} />
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">
            Chaque jeu s’ouvre sur son site officiel. Clic par erreur : appui long (clic droit sur PC) ou « Pas joué ».
          </p>
        </>
      )}
    </>
  )
}

function GameCard({ game, index, play, streak, today }: { game: Game; index: number; play?: Play; streak: number; today: string }) {
  const [editing, setEditing] = useState(false)
  const played = play !== undefined

  return (
    <Card className="p-3" done={played}>
      <div className="flex items-center gap-3">
        <GameMark name={game.name} index={index} />
        {/* noopener noreferrer : le site du jeu ne voit ni ne contrôle l'onglet de Daily. */}
        <a
          href={game.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void markPlayed(db, game.id, today)}
          // Le clic molette ouvre aussi le jeu, mais le navigateur ne le signale pas comme un clic.
          onAuxClick={(event) => {
            if (event.button === 1) void markPlayed(db, game.id, today)
          }}
          onContextMenu={(event) => {
            if (!played) return
            event.preventDefault()
            void unmarkPlayed(db, game.id, today)
          }}
          className="min-w-0 flex-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="block font-bold">{game.name}</span>
          {played ? (
            <span className="flex items-center gap-1 text-sm font-medium text-mint">
              <span className="pop inline-flex">
                <Icon name="check" size={16} />
              </span>
              Fait{play.score ? ` · ${scoreLabel(play.score)}` : ''}
            </span>
          ) : (
            <span className="block text-sm text-muted">{game.kind || 'À faire'}</span>
          )}
        </a>
        <Streak days={streak} label={`Série de ${game.name}`} />
        {played && (
          <button type="button" onClick={() => void unmarkPlayed(db, game.id, today)} className="shrink-0 rounded-lg px-2 py-2 text-xs text-muted hover:text-fg">
            Pas joué
          </button>
        )}
      </div>

      {played && !editing && (
        <div className="mt-3 flex items-center gap-3 border-t border-line pt-2 text-sm">
          {play.result ? (
            <>
              <span className="flex-1 truncate text-fg-soft">Résultat enregistré</span>
              <button type="button" onClick={() => setEditing(true)} className={ui.link}>
                Modifier
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className={ui.link}>
              Coller mon résultat (facultatif)
            </button>
          )}
        </div>
      )}
      {played && editing && <ResultForm game={game} initial={play.result ?? ''} today={today} onClose={() => setEditing(false)} />}
    </Card>
  )
}

function ResultForm({ game, initial, today, onClose }: { game: Game; initial: string; today: string; onClose: () => void }) {
  const [text, setText] = useState(initial)
  const [error, setError] = useState<string>()

  async function submit() {
    const outcome = await saveResult(db, game.id, today, text)
    if (outcome.ok) onClose()
    else setError(outcome.error)
  }

  return (
    <form
      className="mt-3 space-y-2 border-t border-line pt-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <label className="block text-sm text-fg-soft">
        Texte du bouton Partager de {game.name}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_RESULT_LENGTH}
          rows={4}
          className={`mt-1 font-mono ${ui.input}`}
        />
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3 text-sm">
        <button type="submit" className={ui.primary}>
          Enregistrer
        </button>
        <button type="button" onClick={onClose} className="px-2 text-muted hover:text-fg">
          Annuler
        </button>
      </div>
    </form>
  )
}

function scoreLabel(score: NonNullable<Play['score']>): string {
  if (score.max === null) return `${score.attempts} coups`
  return score.attempts === null ? `Perdu (X/${score.max})` : `${score.attempts}/${score.max}`
}
