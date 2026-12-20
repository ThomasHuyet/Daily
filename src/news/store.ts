import { addDays, dayOf, type Day } from '../lib/days'
import type { DailyDB } from '../games/db'
import { recentHeadlines } from './edition'
import { newsResponseSchema, type NewsResponse } from './headline'

export const KEEP_DAYS = 7

export type Fetcher = (topic: string) => Promise<NewsResponse>

/** Appel à la fonction serveur ; la réponse est contrôlée avant d'être enregistrée. */
export const fetchTopic: Fetcher = async (topic) => {
  const response = await fetch(`/api/news?topic=${encodeURIComponent(topic)}`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return newsResponseSchema.parse(await response.json())
}

/** Vrai si l'édition du jour de ce sujet n'a pas encore été préparée. */
export async function needsRefresh(db: DailyDB, topic: string, today: Day): Promise<boolean> {
  return (await db.editions.get(topic))?.day !== today
}

/**
 * Lit les flux du sujet et enregistre les titres des dernières 24 h.
 * Un titre déjà connu garde son état « lu ».
 */
export async function refreshTopic(db: DailyDB, topic: string, fetcher: Fetcher = fetchTopic, now = new Date()): Promise<void> {
  const response = await fetcher(topic)
  const today = dayOf(now)
  const headlines = recentHeadlines(response.headlines, now)
  await db.transaction('rw', db.headlines, db.editions, async () => {
    for (const h of headlines) {
      const id = `${topic}:${h.link}`
      const existing = await db.headlines.get(id)
      await db.headlines.put({ ...h, id, topic, day: existing?.day ?? today, read: existing?.read ?? false })
    }
    await db.editions.put({ topic, day: today, fetchedAt: now.toISOString(), failed: response.failed })
  })
}

/** Efface les titres de plus de 7 jours. */
export async function purgeOld(db: DailyDB, today: Day): Promise<void> {
  const limit = `${addDays(today, -KEEP_DAYS)}T00:00:00.000Z`
  await db.headlines.where('publishedAt').below(limit).delete()
}

/** Marque un article comme lu, dans tous les sujets où il apparaît. */
export async function markRead(db: DailyDB, link: string): Promise<void> {
  await db.headlines.filter((h) => h.link === link).modify({ read: true })
}

/** « Tout marquer comme lu » sur un onglet. */
export async function markAllRead(db: DailyDB, links: readonly string[]): Promise<void> {
  const set = new Set(links)
  await db.headlines.filter((h) => set.has(h.link)).modify({ read: true })
}

/** Titres des dernières 24 h, du plus récent au plus ancien (à appeler dans useLiveQuery). */
export function lastDayHeadlines(db: DailyDB) {
  const since = new Date(Date.now() - 86_400_000).toISOString()
  return db.headlines.where('publishedAt').aboveOrEqual(since).reverse().sortBy('publishedAt')
}
