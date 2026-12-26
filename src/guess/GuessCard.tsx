import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, type Play } from '../games/db'
import { playId } from '../games/plays'
import type { Day } from '../lib/days'
import { hideYears } from '../order/puzzle'
import { LevelPicker, LoadError, ShareResult, WikipediaCredit } from '../ui/houseGame'
import { Card, Icon, Streak, ui } from '../ui/components'
import { fullDate, GUESS_GAME, GUESS_LEVELS, shareText, type GuessLevel, type GuessLevelId } from './puzzle'
import { loadGuess, prepareGuesses, submitGuess, type Guess } from './store'

type Question = NonNullable<Guess['question']>

/** « Que s'est-il passé ? », sous « Remets dans l'ordre » sur la page Jeux. */
export function GuessCard({ today, streak }: { today: Day; streak: number }) {
  // `undefined` pendant la lecture de la base ; `null` pour une partie pas encore prête ou pas encore jouée.
  const games = useLiveQuery(
    () => Promise.all(GUESS_LEVELS.map(async (level) => ({ level, guess: await loadGuess(db, today, level), play: (await db.plays.get(playId(today, level.gameId))) ?? null }))),
    [today],
  )
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [levelId, setLevelId] = useState<GuessLevelId>('facile')
  /** Réponses cochées, gardées quand on passe d'un niveau à l'autre. */
  const [picked, setPicked] = useState<Partial<Record<GuessLevelId, number>>>({})
  const [justPlayed, setJustPlayed] = useState<GuessLevelId>()

  useEffect(() => {
    let current = true
    prepareGuesses(db, today).catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [today, attempt])

  const game = games?.find(({ level }) => level.id === levelId)
  if (!games || !game) return null
  const { level, guess, play } = game

  return (
    <Card tone="pink">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[28px] leading-none font-extrabold tracking-tight">{GUESS_GAME.name}</h2>
        {streak > 0 && <Streak days={streak} label={`Série de ${GUESS_GAME.name}`} />}
      </div>
      <LevelPicker levels={games.map(({ level: l, play: done }) => ({ id: l.id, name: l.name, done: done !== null }))} current={level.id} onSelect={setLevelId} />
      {play ? (
        <Result key={level.id} level={level} guess={guess} play={play} today={today} justPlayed={justPlayed === level.id} />
      ) : guess?.question ? (
        <Quiz
          level={level}
          question={guess.question}
          picked={picked[level.id]}
          onPick={(place) => setPicked({ ...picked, [level.id]: place })}
          onSubmit={(place) => {
            setJustPlayed(level.id)
            void submitGuess(db, today, level, place)
          }}
        />
      ) : guess ? (
        <p className="mt-3">Pas assez d’événements pour ce niveau aujourd’hui. À demain !</p>
      ) : failed ? (
        <LoadError
          onRetry={() => {
            setFailed(false)
            setAttempt(attempt + 1)
          }}
        />
      ) : (
        <p className="mt-3" role="status">
          La partie du jour se prépare…
        </p>
      )}
    </Card>
  )
}

interface QuizProps {
  level: GuessLevel
  question: Question
  picked: number | undefined
  onPick: (place: number) => void
  onSubmit: (place: number) => void
}

function Quiz({ level, question, picked, onPick, onSubmit }: QuizProps) {
  const year = question.choices[question.good]?.year ?? 0
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (picked !== undefined) onSubmit(picked)
      }}
    >
      <p className="mt-3 leading-snug">{level.intro} Un seul essai.</p>
      <fieldset className="mt-3">
        <legend className="mb-3 text-2xl leading-tight font-extrabold">Le {fullDate(question.monthDay, year)}</legend>
        <div className="flex flex-col gap-1.5">
          {question.choices.map((event, place) => (
            <label
              key={place}
              className="tone-white flex min-h-13 cursor-pointer items-center gap-3 rounded-[18px] bg-surface px-4 py-2.5 has-checked:outline-3 has-checked:outline-fg has-focus-visible:ring-4 has-focus-visible:ring-fg/40"
            >
              <input type="radio" name={`reponse-${level.id}`} checked={picked === place} onChange={() => onPick(place)} className="size-5 shrink-0 accent-fg focus-visible:outline-none" />
              <span className="min-w-0 flex-1 text-[17px] leading-tight font-medium [overflow-wrap:anywhere]">{hideYears(event)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={picked === undefined} className={`mt-3 min-h-13 w-full text-lg ${ui.primary}`}>
        Valider ma réponse
      </button>
    </form>
  )
}

/** Après l'essai. La réponse est ouverte tout de suite, puis repliée aux visites suivantes. */
function Result({ level, guess, play, today, justPlayed }: { level: GuessLevel; guess: Guess | null; play: Play; today: Day; justPlayed: boolean }) {
  // Après l'import d'une sauvegarde, le résultat est connu mais pas la réponse donnée.
  if (!guess?.question || guess.answer === undefined) return <p className="mt-3">Déjà joué aujourd’hui : {play.result?.toLowerCase()}. À demain !</p>

  const { choices, good, monthDay } = guess.question
  const found = guess.answer === good
  return (
    <>
      <p className="mt-3 text-lg font-semibold" role="status">
        {found ? 'Trouvé !' : 'Raté pour cette fois.'}
      </p>
      <details open={justPlayed} className="group mt-1">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium underline">La réponse</summary>
        <ul className="flex flex-col gap-1.5">
          {/* La bonne réponse d'abord, puis les autres avec leur vraie date. */}
          {[good, ...choices.map((_, place) => place).filter((place) => place !== good)].map((place) => {
            const event = choices[place]
            if (!event) return null
            const mark = place === good ? 'La bonne réponse' : place === guess.answer ? 'Ta réponse' : undefined
            return (
              <li key={place} className="tone-white rounded-[18px] bg-surface px-4 py-3">
                <span className="flex flex-wrap items-center justify-between gap-x-3">
                  <span className="text-xl font-extrabold">{fullDate(monthDay, event.year)}</span>
                  {mark && (
                    <span className="flex items-center gap-1 text-sm font-medium">
                      <Icon name={place === good ? 'check' : 'close'} size={16} />
                      {mark}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block leading-snug">{event.text}</span>
                <a href={event.url} target="_blank" rel="noopener noreferrer" className="-mb-2 inline-flex min-h-11 items-center text-sm font-medium underline">
                  Lire sur Wikipédia
                </a>
              </li>
            )
          })}
        </ul>
        <WikipediaCredit />
      </details>
      <ShareResult text={shareText(today, level, found)} />
    </>
  )
}
