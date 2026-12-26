import { addDays, dayOf, type Day } from '../lib/days'
import type { DailyDB, StoredHeadline } from '../games/db'
import { hiddenBy, loadDismissed } from './dismissed'
import { recentHeadlines } from './edition'
import { newsResponseSchema, type NewsResponse } from './headline'
import { loadSources, loadTopicSettings } from '../settings/settings'
import { AI_TOPIC, isAboutAi } from './sources'

/** Un mois d'articles, pour l'onglet « Mois ». */
export const KEEP_DAYS = 31
export const WEEK = 7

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
 * Lit les flux du sujet et enregistre les titres du dernier mois publiés par les médias choisis.
 * Un titre déjà connu garde son état « lu » et le jour de sa lecture.
 */
export async function refreshTopic(db: DailyDB, topic: string, fetcher: Fetcher = fetchTopic, now = new Date()): Promise<void> {
  const response = await fetcher(topic)
  const today = dayOf(now)
  const sources = await loadSources(db)
  const headlines = recentHeadlines(
    response.headlines.filter((h) => sources.includes(h.source)),
    now,
    KEEP_DAYS,
  )
  await db.transaction('rw', db.headlines, db.editions, async () => {
    for (const h of headlines) {
      const id = `${topic}:${h.link}`
      const existing = await db.headlines.get(id)
      await db.headlines.put({ ...h, id, topic, day: existing?.day ?? today, read: existing?.read ?? false, readDay: existing?.readDay })
    }
    await db.editions.put({ topic, day: today, fetchedAt: now.toISOString(), failed: response.failed.filter((name) => sources.includes(name)) })
  })
}

/** Efface les titres de plus d'un mois. */
export async function purgeOld(db: DailyDB, today: Day): Promise<void> {
  const limit = `${addDays(today, -KEEP_DAYS)}T00:00:00.000Z`
  await db.headlines.where('publishedAt').below(limit).delete()
}

/**
 * Marque un article comme lu dans tous les sujets où il apparaît. La lecture ne compte
 * que pour le sujet où il a été ouvert (aucun depuis les favoris).
 */
export async function markRead(db: DailyDB, link: string, topic: string | undefined, today: Day): Promise<void> {
  await db.headlines
    .filter((h) => h.link === link)
    .modify((h) => {
      h.read = true
      // Les articles du thème IA sont enregistrés dans leur thème d'origine.
      if (h.topic === topic || topic === AI_TOPIC) h.readDay = today
    })
}

/** Nombre de sujets où au moins un article a été lu ce jour-là. */
export async function topicsReadOn(db: DailyDB, day: Day): Promise<number> {
  const read = await db.headlines.filter((h) => h.readDay === day).toArray()
  return new Set(read.map((h) => (isAboutAi(h.title) ? AI_TOPIC : h.topic))).size
}

/**
 * Titres des `days` derniers jours, des médias choisis et sans les cartes écartées, du plus récent au plus ancien (à appeler dans useLiveQuery).
 * Ceux qui parlent d'IA passent dans le thème IA s'il est suivi ; sinon ils restent dans leur thème d'origine.
 */
export async function headlinesSince(db: DailyDB, days: number, now = new Date()): Promise<StoredHeadline[]> {
  const sources = await loadSources(db)
  const since = new Date(now.getTime() - days * 86_400_000).toISOString()
  const headlines = await db.headlines.where('publishedAt').aboveOrEqual(since).reverse().sortBy('publishedAt')
  const aiFollowed = (await loadTopicSettings(db)).some((t) => t.id === AI_TOPIC && t.followed)
  const hidden = hiddenBy(await loadDismissed(db), now)
  return headlines.filter((h) => sources.includes(h.source) && !hidden(h)).map((h) => (aiFollowed && isAboutAi(h.title) ? { ...h, topic: AI_TOPIC } : h))
}
