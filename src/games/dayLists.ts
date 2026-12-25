import type { Day } from '../lib/days'
import type { DailyDB } from './db'
import { isDayComplete } from './stats'

/**
 * Note la liste de jeux d'un jour où au moins un jeu a été ouvert.
 *
 * Un jour bouclé garde sa liste : un jeu ajouté ensuite compte à partir du
 * lendemain. Un jour pas encore bouclé suit la liste actuelle.
 * À appeler dans une transaction qui couvre `plays` et `days`.
 */
export async function syncDayList(db: DailyDB, day: Day, gameIds: readonly string[]): Promise<void> {
  const played = new Set((await db.plays.where('day').equals(day).toArray()).map((p) => p.gameId))
  if (played.size === 0) {
    await db.days.delete(day)
    return
  }
  const saved = await db.days.get(day)
  if (saved && isDayComplete(saved.gameIds, played)) return
  await db.days.put({ day, gameIds: [...gameIds] })
}
