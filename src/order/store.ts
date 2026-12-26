import { z } from 'zod'
import { eventSchema, pickEvents } from '../events/event'
import type { DailyDB, Play } from '../games/db'
import { playId } from '../games/plays'
import type { Day } from '../lib/days'
import { fetchEvents, loadPacket, type EventsFetcher } from '../packet/store'
import { checkOrder, EVENT_COUNT, mixEvents, ORDER_GAME, scoreOf } from './puzzle'

const puzzleSchema = z.object({
  day: z.string(),
  /** Dans l'ordre de départ, donc mélangés. */
  events: z.array(eventSchema).length(EVENT_COUNT),
  /** Ordre donné par le joueur, une fois vérifié. */
  answer: z.array(z.number().int().min(0).max(EVENT_COUNT - 1)).length(EVENT_COUNT).optional(),
})
/** Partie du jour, gardée telle quelle : elle ne change pas d'une ouverture à l'autre et se joue hors ligne. */
export type Puzzle = z.infer<typeof puzzleSchema>

const KEY = 'order'

export async function loadPuzzle(db: DailyDB, day: Day): Promise<Puzzle | null> {
  const parsed = puzzleSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success && parsed.data.day === day ? parsed.data : null
}

/**
 * Prépare la partie du jour avec les événements de la carte « Ce jour-là », ou en les demandant
 * directement si le paquet n'est pas encore composé. Renvoie `false` si ce jour ne permet pas de jouer.
 */
export async function preparePuzzle(db: DailyDB, day: Day, fetcher: EventsFetcher = fetchEvents): Promise<boolean> {
  if (await loadPuzzle(db, day)) return true
  const packet = await loadPacket(db)
  const source = packet?.day === day && packet.events.length > 0 ? packet.events : pickEvents(await fetcher(day.slice(5)))
  const events = mixEvents(source, day)
  if (!events) return false
  await db.transaction('rw', db.settings, async () => {
    if (!(await loadPuzzle(db, day))) await db.settings.put({ key: KEY, value: puzzleSchema.parse({ day, events }) })
  })
  return true
}

/** Enregistre l'unique essai du jour. Un deuxième est ignoré, même depuis un autre onglet. */
export async function submitOrder(db: DailyDB, day: Day, answer: readonly number[], now = new Date()): Promise<void> {
  const id = playId(day, ORDER_GAME.id)
  await db.transaction('rw', db.settings, db.plays, async () => {
    const puzzle = await loadPuzzle(db, day)
    if (!puzzle || (await db.plays.get(id))) return
    const score = scoreOf(checkOrder(puzzle.events, answer))
    await db.settings.put({ key: KEY, value: puzzleSchema.parse({ ...puzzle, answer }) })
    // Rangée avec les autres parties : séries, calendrier et sauvegarde la reprennent sans changer la base.
    await db.plays.add({ id, gameId: ORDER_GAME.id, day, openedAt: now.toISOString(), result: resultText(score) })
  })
}

const resultText = (score: number) => `${score} sur ${EVENT_COUNT}`

/** Nombre de parties sans faute. */
export const perfectGames = (plays: readonly Play[]) => plays.filter((p) => p.gameId === ORDER_GAME.id && p.result === resultText(EVENT_COUNT)).length
