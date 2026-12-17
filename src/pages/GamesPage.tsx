import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import type { Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { markPlayed, saveResult, sortGames, unmarkPlayed } from '../games/plays'
import { MAX_RESULT_LENGTH } from '../games/result'
import { useToday } from '../lib/useToday'
import { useGames } from '../settings/settings'
import { Card, PageTitle } from '../ui/components'

export function GamesPage() {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.where('day').equals(today).toArray(), [today])
  const list = useGames()
  if (!plays || !list) return null

  const byGame = new Map(plays.map((play) => [play.gameId, play]))
  const games = sortGames(list, plays)
  const done = list.filter((g) => byGame.has(g.id)).length

  return (
    <>
      <PageTitle subtitle={`${done} sur ${list.length} ouverts aujourd’hui. Chaque jeu s’ouvre sur son site officiel.`}>Jeux</PageTitle>
      <ul className="space-y-3">
        {games.map((game) => (
          <li key={game.id}>
            <GameCard game={game} play={byGame.get(game.id)} today={today} />
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-slate-500">
        Un jeu ouvert passe en transparent jusqu’à minuit. Clic par erreur : appui long (clic droit sur PC) ou « Pas joué ».
      </p>
    </>
  )
}

function GameCard({ game, play, today }: { game: Game; play?: Play; today: string }) {
  const [editing, setEditing] = useState(false)
  const played = play !== undefined

  return (
    <Card className={`transition-opacity ${played ? 'opacity-50 focus-within:opacity-100 hover:opacity-100' : ''}`}>
      <div className="flex items-center gap-3">
        {/* noopener noreferrer : le site du jeu ne voit ni ne contrôle l'onglet de Daily. */}
        <a
          href={game.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void markPlayed(db, game.id, today)}
          onContextMenu={(event) => {
            if (!played) return
            event.preventDefault()
            void unmarkPlayed(db, game.id, today)
          }}
          className="min-w-0 flex-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <span className="block text-lg font-semibold">{game.name}</span>
          <span className="block text-sm text-slate-400">
            {game.kind}
            {played && ' · ouvert aujourd’hui'}
          </span>
        </a>
        {played && (
          <button type="button" onClick={() => void unmarkPlayed(db, game.id, today)} className="shrink-0 text-xs text-slate-400 hover:text-slate-200">
            Pas joué
          </button>
        )}
      </div>

      {played && !editing && (
        <div className="mt-3 flex items-center gap-3 border-t border-slate-700 pt-3 text-sm">
          {play.result ? (
            <>
              <span className="flex-1 truncate text-slate-300">{play.score ? scoreLabel(play.score) : 'Résultat enregistré'}</span>
              <button type="button" onClick={() => setEditing(true)} className="text-amber-400 hover:underline">
                Modifier
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className="text-amber-400 hover:underline">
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
      className="mt-3 space-y-2 border-t border-slate-700 pt-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <label className="block text-sm text-slate-300">
        Texte du bouton Partager de {game.name}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_RESULT_LENGTH}
          rows={4}
          className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 font-mono text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
        />
      </label>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-3 text-sm">
        <button type="submit" className="rounded-lg bg-amber-400 px-3 py-1.5 font-medium text-slate-950 hover:bg-amber-300">
          Enregistrer
        </button>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-200">
          Annuler
        </button>
      </div>
    </form>
  )
}

function scoreLabel(score: NonNullable<Play['score']>): string {
  return score.attempts === null ? `Perdu (X/${score.max})` : `${score.attempts}/${score.max}`
}
