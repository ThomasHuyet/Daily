import { addDays, dayOf, type Day } from '../lib/days'
import type { DailyDB, StoredHeadline } from '../games/db'
import { hiddenBy, loadDismissed } from './dismissed'
import { recentHeadlines } from './edition'
import { newsResponseSchema, type Headline, type NewsResponse } from './headline'
import { FeedReadError, fetchFeed, forgetCode, loadCode, loadFeeds, loadReading, type FeedFetcher } from './ownFeeds'
import { loadSources, loadTopicSettings } from '../settings/settings'
import { AI_TOPIC, isAboutAi, isCovered } from './sources'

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
 * Lit les flux du sujet et enregistre les titres du dernier mois publiés par les médias choisis et les flux ajoutés.
 * Un flux ajouté qui ne répond pas est signalé, sans bloquer les autres.
 * Un titre déjà connu garde son état « lu » et le jour de sa lecture.
 */
export async function refreshTopic(db: DailyDB, topic: string, fetcher: Fetcher = fetchTopic, now = new Date(), feedFetcher: FeedFetcher = fetchFeed): Promise<void> {
  const sources = await loadSources(db)
  const own = (await loadFeeds(db)).filter((f) => f.topic === topic && !f.paused)
  const code = own.length > 0 ? await loadCode(db) : ''
  const [response, ownResults] = await Promise.all([
    // Un thème peut n'être alimenté que par des flux ajoutés.
    own.length > 0 && !isCovered(topic, sources) ? { headlines: [], failed: [] } : fetcher(topic),
    Promise.allSettled(own.map((f) => feedFetcher(f.url, code))),
  ])
  const ownHeadlines = ownResults.flatMap((r, i): Headline[] => (r.status === 'fulfilled' ? r.value.headlines.map((h) => ({ ...h, source: own[i]?.name ?? h.source, own: true })) : []))
  const failed = [...response.failed.filter((name) => sources.includes(name)), ...own.filter((_, i) => ownResults[i]?.status === 'rejected').map((f) => f.name)]
  // Code changé depuis : on l'oublie, et « Mes flux » le redemande.
  if (ownResults.some((r) => r.status === 'rejected' && r.reason instanceof FeedReadError && r.reason.badCode)) await forgetCode(db)
  const today = dayOf(now)
  const headlines = recentHeadlines(
    [...response.headlines.filter((h) => sources.includes(h.source)), ...ownHeadlines],
    now,
    KEEP_DAYS,
  )
  await db.transaction('rw', db.headlines, db.editions, async () => {
    for (const h of headlines) {
      const id = `${topic}:${h.link}`
      const existing = await db.headlines.get(id)
      await db.headlines.put({ ...h, id, topic, day: existing?.day ?? today, read: existing?.read ?? false, readDay: existing?.readDay })
    }
    await db.editions.put({ topic, day: today, fetchedAt: now.toISOString(), failed })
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
 * Titres des `days` derniers jours, des sources choisies et sans les cartes écartées, du plus récent au plus ancien (à appeler dans useLiveQuery).
 * Ceux qui parlent d'IA passent dans le thème IA s'il est suivi ; sinon ils restent dans leur thème d'origine.
 */
export async function headlinesSince(db: DailyDB, days: number, now = new Date()): Promise<StoredHeadline[]> {
  const { sources } = await loadReading(db)
  const since = new Date(now.getTime() - days * 86_400_000).toISOString()
  const headlines = await db.headlines.where('publishedAt').aboveOrEqual(since).reverse().sortBy('publishedAt')
  const aiFollowed = (await loadTopicSettings(db)).some((t) => t.id === AI_TOPIC && t.followed)
  const hidden = hiddenBy(await loadDismissed(db), now)
  return headlines.filter((h) => sources.includes(h.source) && !hidden(h)).map((h) => (aiFollowed && isAboutAi(h.title) ? { ...h, topic: AI_TOPIC } : h))
}
