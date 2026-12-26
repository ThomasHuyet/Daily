import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, type Play } from '../games/db'
import { playId } from '../games/plays'
import { formatMonthDay, type Day } from '../lib/days'
import { share } from '../packet/share'
import { Card, Icon, Streak, ui } from '../ui/components'
import { LEVELS, ORDER_GAME, type Level, type LevelId } from './levels'
import { checkOrder, scoreOf, shareText, solution, verdict, yearLabel } from './puzzle'
import { SortableEvents } from './SortableEvents'
import { loadPuzzle, preparePuzzles, submitOrder, type Puzzle } from './store'

type Status = 'loading' | 'done' | 'error'

/** « Remets dans l'ordre », en tête de la page Jeux. */
export function OrderCard({ today, streak }: { today: Day; streak: number }) {
  // `undefined` pendant la lecture de la base ; `null` pour une partie pas encore prête ou pas encore jouée.
  const games = useLiveQuery(
    () => Promise.all(LEVELS.map(async (level) => ({ level, puzzle: await loadPuzzle(db, today, level), play: (await db.plays.get(playId(today, level.gameId))) ?? null }))),
    [today],
  )
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)
  const [levelId, setLevelId] = useState<LevelId>('facile')
  /** Ordres en cours, gardés quand on passe d'un niveau à l'autre. */
  const [orders, setOrders] = useState<Partial<Record<LevelId, number[]>>>({})
  const [justPlayed, setJustPlayed] = useState<LevelId>()

  useEffect(() => {
    let current = true
    preparePuzzles(db, today).then(
      () => current && setStatus('done'),
      () => current && setStatus('error'),
    )
    return () => {
      current = false
    }
  }, [today, attempt])

  if (!games) return null

  // Un niveau sans assez d'événements ce jour-là disparaît, sauf s'il a déjà été joué (sauvegarde importée).
  const offered = games.filter(({ level, puzzle, play }) => level.id === 'facile' || play || puzzle?.events.length !== 0)
  const game = offered.find(({ level }) => level.id === levelId) ?? offered[0]
  if (!game) return null
  const { level, puzzle, play } = game

  return (
    <Card tone="lilac">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[28px] leading-none font-extrabold tracking-tight">{ORDER_GAME.name}</h2>
        {streak > 0 && <Streak days={streak} label={`Série de ${ORDER_GAME.name}`} />}
      </div>
      {offered.length > 1 && (
        <div role="group" aria-label="Niveau de difficulté" className="mt-4 flex gap-1 rounded-2xl bg-surface-2 p-1">
          {offered.map(({ level: l, play: done }) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={l.id === level.id}
              onClick={() => setLevelId(l.id)}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 font-semibold focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none ${l.id === level.id ? 'bg-accent text-on-accent' : ''}`}
            >
              {l.name}
              {done && (
                <>
                  <Icon name="check" size={16} />
                  <span className="sr-only">, joué</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
      {play ? (
        <Result key={level.id} level={level} puzzle={puzzle} play={play} today={today} justPlayed={justPlayed === level.id} />
      ) : puzzle && puzzle.events.length > 0 ? (
        <Board
          key={level.id}
          level={level}
          puzzle={puzzle}
          order={orders[level.id] ?? puzzle.events.map((_, i) => i)}
          onChange={(order) => setOrders({ ...orders, [level.id]: order })}
          onSubmit={(order) => {
            setJustPlayed(level.id)
            void submitOrder(db, today, level, order)
          }}
        />
      ) : puzzle ? (
        <p className="mt-3">Pas assez d’événements pour jouer aujourd’hui. À demain !</p>
      ) : status === 'error' ? (
        <>
          <p className="mt-3">Impossible de charger les événements du jour. Vérifie ta connexion.</p>
          <button
            type="button"
            className={`mt-3 ${ui.primary}`}
            onClick={() => {
              setStatus('loading')
              setAttempt(attempt + 1)
            }}
          >
            Réessayer
          </button>
        </>
      ) : (
        <p className="mt-3" role="status">
          La partie du jour se prépare…
        </p>
      )}
    </Card>
  )
}

interface BoardProps {
  level: Level
  puzzle: Puzzle
  order: readonly number[]
  onChange: (order: number[]) => void
  onSubmit: (order: readonly number[]) => void
}

function Board({ level, puzzle, order, onChange, onSubmit }: BoardProps) {
  return (
    <>
      <p className="mt-3 mb-3 leading-snug">
        {level.intro(formatMonthDay(puzzle.day))}. Range-les du plus ancien au plus récent, en un seul essai.
      </p>
      <SortableEvents events={puzzle.events} order={order} onChange={onChange} />
      <button type="button" className={`mt-3 min-h-13 w-full text-lg ${ui.primary}`} onClick={() => onSubmit(order)}>
        Vérifier mon ordre
      </button>
    </>
  )
}

/** Après l'essai : le score et le partage. La réponse est ouverte tout de suite, puis repliée aux visites suivantes. */
function Result({ level, puzzle, play, today, justPlayed }: { level: Level; puzzle: Puzzle | null; play: Play; today: Day; justPlayed: boolean }) {
  const [message, setMessage] = useState('')
  // Après l'import d'une sauvegarde, le score est connu mais pas l'ordre donné.
  if (!puzzle?.answer) return <p className="mt-3">Déjà joué aujourd’hui : {play.result}. À demain !</p>

  const marks = checkOrder(puzzle.events, puzzle.answer)
  const score = scoreOf(marks)
  const text = shareText(today, level, marks)

  async function send() {
    const outcome = await share({ text })
    setMessage(outcome === 'copied' ? 'Copié : colle-le dans un message à ton ami.' : outcome === 'failed' ? 'Le partage n’a pas marché sur ce navigateur.' : '')
  }

  return (
    <>
      <p className="mt-3 text-lg font-semibold" role="status">
        {score} sur {level.count}. {verdict(score, level.count)}
      </p>
      <details open={justPlayed} className="group mt-1">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium underline">La réponse</summary>
        <ol className="flex flex-col gap-1.5">
          {solution(puzzle.events, puzzle.answer).map((event, place) => (
            <li key={event.url + event.year + event.text} className="tone-white rounded-[18px] bg-surface px-4 py-3">
              <span className="flex items-center justify-between gap-3">
                <span className="text-xl font-extrabold">{yearLabel(event.year)}</span>
                <span className="flex items-center gap-1 text-sm font-medium">
                  <Icon name={marks[place] ? 'check' : 'close'} size={16} />
                  {marks[place] ? 'Bien placé' : 'Mal placé'}
                </span>
              </span>
              <span className="mt-0.5 block leading-snug">{event.text}</span>
              <a href={event.url} target="_blank" rel="noopener noreferrer" className="-mb-2 inline-flex min-h-11 items-center text-sm font-medium underline">
                Lire sur Wikipédia
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm">
          Textes de Wikipédia, années cachées pendant la partie,{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer" className="underline">
            licence CC BY-SA 4.0
          </a>
          .
        </p>
      </details>
      <button type="button" className={`mt-3 min-h-13 w-full text-lg ${ui.primary}`} onClick={() => void send()}>
        <Icon name="send" size={20} />
        Envoyer mon résultat
      </button>
      <p role="status" className="text-sm font-medium not-empty:mt-2">
        {message}
      </p>
    </>
  )
}
