import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, type Play } from '../games/db'
import { playId } from '../games/plays'
import { formatMonthDay, type Day } from '../lib/days'
import { share } from '../packet/share'
import { Card, Icon, Streak, ui } from '../ui/components'
import { checkOrder, EVENT_COUNT, ORDER_GAME, scoreOf, shareText, solution, verdict, yearLabel } from './puzzle'
import { SortableEvents } from './SortableEvents'
import { loadPuzzle, preparePuzzle, submitOrder, type Puzzle } from './store'

type Status = 'loading' | 'ready' | 'none' | 'error'

/** « Remets dans l'ordre », en tête de la page Jeux. */
export function OrderCard({ today, streak }: { today: Day; streak: number }) {
  // `undefined` pendant la lecture de la base, `null` s'il n'y a rien.
  const puzzle = useLiveQuery(() => loadPuzzle(db, today), [today])
  const play = useLiveQuery(async () => (await db.plays.get(playId(today, ORDER_GAME.id))) ?? null, [today])
  const [status, setStatus] = useState<Status>('loading')
  const [attempt, setAttempt] = useState(0)
  const [justPlayed, setJustPlayed] = useState(false)

  useEffect(() => {
    let current = true
    preparePuzzle(db, today).then(
      (ok) => current && setStatus(ok ? 'ready' : 'none'),
      () => current && setStatus('error'),
    )
    return () => {
      current = false
    }
  }, [today, attempt])

  if (puzzle === undefined || play === undefined) return null

  return (
    <Card tone="lilac">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[28px] leading-none font-extrabold tracking-tight">{ORDER_GAME.name}</h2>
        {streak > 0 && <Streak days={streak} label={`Série de ${ORDER_GAME.name}`} />}
      </div>
      {play ? (
        <Result puzzle={puzzle} play={play} today={today} justPlayed={justPlayed} />
      ) : puzzle ? (
        <Board
          puzzle={puzzle}
          onSubmit={(order) => {
            setJustPlayed(true)
            void submitOrder(db, today, order)
          }}
        />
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
          {status === 'none' ? 'Pas assez d’événements pour jouer aujourd’hui. À demain !' : 'La partie du jour se prépare…'}
        </p>
      )}
    </Card>
  )
}

function Board({ puzzle, onSubmit }: { puzzle: Puzzle; onSubmit: (order: number[]) => void }) {
  const [order, setOrder] = useState(() => puzzle.events.map((_, i) => i))
  return (
    <>
      <p className="mt-3 mb-3 leading-snug">Trois événements d’un {formatMonthDay(puzzle.day)}, du plus ancien au plus récent. Un seul essai.</p>
      <SortableEvents events={puzzle.events} order={order} onChange={setOrder} />
      <button type="button" className={`mt-3 min-h-13 w-full text-lg ${ui.primary}`} onClick={() => onSubmit(order)}>
        Vérifier mon ordre
      </button>
    </>
  )
}

/** Après l'essai : le score et le partage. La réponse est ouverte tout de suite, puis repliée aux visites suivantes. */
function Result({ puzzle, play, today, justPlayed }: { puzzle: Puzzle | null; play: Play; today: Day; justPlayed: boolean }) {
  const [message, setMessage] = useState('')
  // Après l'import d'une sauvegarde, le score est connu mais pas l'ordre donné.
  if (!puzzle?.answer) return <p className="mt-3">Déjà joué aujourd’hui : {play.result}. À demain !</p>

  const marks = checkOrder(puzzle.events, puzzle.answer)
  const score = scoreOf(marks)
  const text = shareText(today, marks)

  async function send() {
    const outcome = await share({ text })
    setMessage(outcome === 'copied' ? 'Copié : colle-le dans un message à ton ami.' : outcome === 'failed' ? 'Le partage n’a pas marché sur ce navigateur.' : '')
  }

  return (
    <>
      <p className="mt-3 text-lg font-semibold" role="status">
        {score} sur {EVENT_COUNT}. {verdict(score)}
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
