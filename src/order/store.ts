import { z } from 'zod'
import { eventSchema, pickEvents, type HistoricEvent } from '../events/event'
import type { DailyDB, Play } from '../games/db'
import { playId } from '../games/plays'
import type { Day } from '../lib/days'
import { fetchEvents, loadPacket, type EventsFetcher } from '../packet/store'
import { levelEvents, levelOf, LEVELS, type Level } from './levels'
import { checkOrder, mixEvents, scoreOf } from './puzzle'

const MAX_EVENTS = 5
const puzzleSchema = z.object({
  day: z.string(),
  /** Dans l'ordre de départ, donc mélangés. Vide : ce jour ne permet pas de jouer à ce niveau. */
  events: z.array(eventSchema).max(MAX_EVENTS),
  /** Ordre donné par le joueur, une fois vérifié. */
  answer: z.array(z.number().int().min(0).max(MAX_EVENTS - 1)).max(MAX_EVENTS).optional(),
})
/** Partie du jour d'un niveau, gardée telle quelle : elle ne change pas d'une ouverture à l'autre et se joue hors ligne. */
export type Puzzle = z.infer<typeof puzzleSchema>

/** « Facile » garde le réglage du jeu d'avant les niveaux : la partie du jour en cours n'est pas perdue. */
const keyOf = (level: Level) => (level.id === 'facile' ? 'order' : `order-${level.id}`)

export async function loadPuzzle(db: DailyDB, day: Day, level: Level): Promise<Puzzle | null> {
  const parsed = puzzleSchema.safeParse((await db.settings.get(keyOf(level)))?.value)
  return parsed.success && parsed.data.day === day ? parsed.data : null
}

/**
 * Prépare les parties du jour. « Facile » reprend les événements de la carte « Ce jour-là » s'ils sont là,
 * et reste donc jouable même si la demande des autres événements échoue.
 */
export async function preparePuzzles(db: DailyDB, day: Day, fetcher: EventsFetcher = fetchEvents): Promise<void> {
  const missing: Level[] = []
  for (const level of LEVELS) if (!(await loadPuzzle(db, day, level))) missing.push(level)
  if (missing.length === 0) return

  let request: Promise<HistoricEvent[]> | undefined
  const all = () => (request ??= fetcher(day.slice(5)))
  for (const level of missing) {
    const events = level.id === 'facile' ? await cardEvents(db, day, all) : levelEvents(await all(), day)[level.id]
    const value = puzzleSchema.parse({ day, events: mixEvents(events ?? [], day, level.count) ?? [] })
    await db.transaction('rw', db.settings, async () => {
      if (!(await loadPuzzle(db, day, level))) await db.settings.put({ key: keyOf(level), value })
    })
  }
}

async function cardEvents(db: DailyDB, day: Day, all: () => Promise<HistoricEvent[]>): Promise<HistoricEvent[]> {
  const packet = await loadPacket(db)
  return packet?.day === day && packet.events.length > 0 ? packet.events : pickEvents(await all())
}

/** Enregistre l'unique essai du jour pour ce niveau. Un deuxième est ignoré, même depuis un autre onglet. */
export async function submitOrder(db: DailyDB, day: Day, level: Level, answer: readonly number[], now = new Date()): Promise<void> {
  const id = playId(day, level.gameId)
  await db.transaction('rw', db.settings, db.plays, async () => {
    const puzzle = await loadPuzzle(db, day, level)
    if (!puzzle || puzzle.events.length === 0 || (await db.plays.get(id))) return
    const score = scoreOf(checkOrder(puzzle.events, answer))
    await db.settings.put({ key: keyOf(level), value: puzzleSchema.parse({ ...puzzle, answer }) })
    // Rangée avec les autres parties : séries, calendrier et sauvegarde la reprennent sans changer la base.
    await db.plays.add({ id, gameId: level.gameId, day, openedAt: now.toISOString(), result: resultText(score, level) })
  })
}

const resultText = (score: number, level: Level) => `${score} sur ${level.count}`

/** Nombre de parties sans faute, tous niveaux confondus. */
export const perfectGames = (plays: readonly Play[]) =>
  plays.filter((p) => {
    const level = levelOf(p.gameId)
    return level !== undefined && p.result === resultText(level.count, level)
  }).length
