import { z } from 'zod'
import { eventSchema } from '../events/event'
import type { DailyDB, Play } from '../games/db'
import { playId } from '../games/plays'
import type { Day } from '../lib/days'
import { fetchEvents, type EventsFetcher } from '../packet/store'
import { CHOICES, easyQuestion, GUESS_LEVELS, mediumQuestion, questionDays, type GuessLevel } from './puzzle'

const placeSchema = z.number().int().min(0).max(CHOICES - 1)
const guessSchema = z.object({
  day: z.string(),
  /** Question du jour. Absente : aucun des jours essayés n'a assez d'événements. */
  question: z
    .object({
      /** Jour de l'année de la date à trouver, « MM-JJ ». */
      monthDay: z.string(),
      choices: z.array(eventSchema).length(CHOICES),
      good: placeSchema,
    })
    .optional(),
  /** Réponse du joueur, une fois vérifiée. */
  answer: placeSchema.optional(),
})
/** Partie du jour d'un niveau, gardée telle quelle : elle ne change pas d'une ouverture à l'autre et se joue hors ligne. */
export type Guess = z.infer<typeof guessSchema>

const keyOf = (level: GuessLevel) => `guess-${level.id}`

export async function loadGuess(db: DailyDB, day: Day, level: GuessLevel): Promise<Guess | null> {
  const parsed = guessSchema.safeParse((await db.settings.get(keyOf(level)))?.value)
  return parsed.success && parsed.data.day === day ? parsed.data : null
}

/** Prépare les parties du jour. Un niveau en échec n'empêche pas l'autre ; l'erreur est renvoyée à la fin. */
export async function prepareGuesses(db: DailyDB, day: Day, fetcher: EventsFetcher = fetchEvents): Promise<void> {
  const results = await Promise.allSettled(GUESS_LEVELS.map((level) => prepareGuess(db, day, level, fetcher)))
  const failed = results.find((r) => r.status === 'rejected')
  if (failed) throw failed.reason
}

async function prepareGuess(db: DailyDB, day: Day, level: GuessLevel, fetcher: EventsFetcher): Promise<void> {
  if (await loadGuess(db, day, level)) return
  let guess: Guess = { day }
  for (const monthDay of questionDays(level, day)) {
    const events = await fetcher(monthDay)
    const question = level.id === 'facile' ? easyQuestion(events, day) : mediumQuestion(events, day)
    if (!question) continue
    guess = { day, question: { monthDay, ...question } }
    break
  }
  const value = guessSchema.parse(guess)
  await db.transaction('rw', db.settings, async () => {
    if (!(await loadGuess(db, day, level))) await db.settings.put({ key: keyOf(level), value })
  })
}

const FOUND = 'Trouvé'

/** Enregistre l'unique essai du jour pour ce niveau. Un deuxième est ignoré, même depuis un autre onglet. */
export async function submitGuess(db: DailyDB, day: Day, level: GuessLevel, answer: number, now = new Date()): Promise<void> {
  const id = playId(day, level.gameId)
  await db.transaction('rw', db.settings, db.plays, async () => {
    const guess = await loadGuess(db, day, level)
    if (!guess?.question || (await db.plays.get(id))) return
    await db.settings.put({ key: keyOf(level), value: guessSchema.parse({ ...guess, answer }) })
    // Rangée avec les autres parties : séries, calendrier et sauvegarde la reprennent sans changer la base.
    await db.plays.add({ id, gameId: level.gameId, day, openedAt: now.toISOString(), result: answer === guess.question.good ? FOUND : 'Raté' })
  })
}

/** Nombre de dates trouvées, tous niveaux confondus. */
export const foundGames = (plays: readonly Play[]) => plays.filter((p) => GUESS_LEVELS.some((l) => l.gameId === p.gameId) && p.result === FOUND).length
