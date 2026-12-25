import type { Day } from '../lib/days'
import { loadGames } from '../settings/settings'
import type { Game } from './catalog'
import { syncDayList } from './dayLists'
import type { DailyDB, Play } from './db'
import { parseScore, pastedResultSchema } from './result'

const gameIds = (games: readonly Game[]) => games.map((g) => g.id)

export const playId = (day: Day, gameId: string) => `${day}:${gameId}`

/** Marque le jeu « joué aujourd'hui ». Une deuxième ouverture ne change rien. */
export async function markPlayed(db: DailyDB, gameId: string, day: Day, now = new Date()): Promise<void> {
  const id = playId(day, gameId)
  await db.transaction('rw', db.plays, db.days, db.settings, async () => {
    if (await db.plays.get(id)) return
    await db.plays.add({ id, gameId, day, openedAt: now.toISOString() })
    await syncDayList(db, day, gameIds(await loadGames(db)))
  })
}

/** Annule un « joué » posé par erreur, résultat collé compris. */
export async function unmarkPlayed(db: DailyDB, gameId: string, day: Day): Promise<void> {
  await db.transaction('rw', db.plays, db.days, db.settings, async () => {
    await db.plays.delete(playId(day, gameId))
    await syncDayList(db, day, gameIds(await loadGames(db)))
  })
}

/** Enregistre le résultat collé, et son score si le format est reconnu. */
export async function saveResult(
  db: DailyDB,
  gameId: string,
  day: Day,
  text: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = pastedResultSchema.safeParse(text)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Résultat invalide.' }
  const updated = await db.plays.update(playId(day, gameId), { result: parsed.data, score: parseScore(gameId, parsed.data) })
  if (updated === 0) return { ok: false, error: 'Ouvre d’abord le jeu aujourd’hui.' }
  return { ok: true }
}

/** Jeux à faire d'abord (dans l'ordre de la liste), puis les jeux déjà joués. */
export function sortGames(games: readonly Game[], todayPlays: readonly Play[]): Game[] {
  const played = new Set(todayPlays.map((play) => play.gameId))
  return [...games.filter((g) => !played.has(g.id)), ...games.filter((g) => played.has(g.id))]
}
