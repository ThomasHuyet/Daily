import { z } from 'zod'
import { eventSchema, eventsResponseSchema, pickEvents, type HistoricEvent } from '../events/event'
import type { DailyDB, StoredHeadline } from '../games/db'
import type { Day } from '../lib/days'
import { headlineSchema } from '../news/headline'
import { headlinesSince, WEEK } from '../news/store'
import { loadTopicSettings, matchesKeywords } from '../settings/settings'
import { NEWS_CARDS, selectNews } from './select'

const storedNewsSchema = headlineSchema.extend({ id: z.string(), topic: z.string(), day: z.string(), read: z.boolean(), readDay: z.string().optional() })
const packetSchema = z.object({
  day: z.string(),
  news: z.array(storedNewsSchema).max(NEWS_CARDS),
  events: z.array(eventSchema).max(3),
  /** News du paquet d'avant, pour ne pas les resservir le lendemain. */
  previous: z.array(storedNewsSchema).max(NEWS_CARDS),
})
/** Paquet du jour, gardé tel quel : il ne change pas d'une ouverture à l'autre et se lit hors ligne. */
export type Packet = z.infer<typeof packetSchema>

const KEY = 'packet'

export async function loadPacket(db: DailyDB): Promise<Packet | null> {
  const parsed = packetSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : null
}

/** Compose le paquet du jour, ou complète celui du jour s'il lui manque des cartes. */
export async function preparePacket(db: DailyDB, today: Day, now = new Date()): Promise<void> {
  await db.transaction('rw', db.settings, db.headlines, async () => {
    const saved = await loadPacket(db)
    const current = saved?.day === today ? saved : null
    if (current?.news.length === NEWS_CARDS) return
    const topics = (await loadTopicSettings(db)).filter((t) => t.followed)
    const headlines = (await headlinesSince(db, WEEK, now)).filter((h) => {
      const topic = topics.find((t) => t.id === h.topic)
      return !topic || matchesKeywords(`${h.title} ${h.summary}`, topic.keywords)
    })
    const previous = current ? current.previous : (saved?.news ?? [])
    const news: StoredHeadline[] = selectNews(headlines, { now, topics: topics.map((t) => t.id), keep: current?.news, previous })
    // Rien à montrer (premier lancement hors ligne, par exemple) : le paquet précédent reste lisible.
    if (news.length === 0) return
    await db.settings.put({ key: KEY, value: packetSchema.parse({ day: today, news, events: current?.events ?? [], previous }) })
  })
}

export type EventsFetcher = (monthDay: string) => Promise<HistoricEvent[]>

export const fetchEvents: EventsFetcher = async (monthDay) => {
  const response = await fetch(`/api/ephemeride?jour=${monthDay}`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return eventsResponseSchema.parse(await response.json()).events
}

/** Ajoute « Ce jour-là » au paquet du jour. En cas d'échec, la carte manque et la prochaine ouverture réessaie. */
export async function addEvents(db: DailyDB, today: Day, fetcher: EventsFetcher = fetchEvents): Promise<void> {
  const before = await loadPacket(db)
  if (before?.day !== today || before.events.length > 0) return
  const events = pickEvents(await fetcher(today.slice(5)))
  await db.transaction('rw', db.settings, async () => {
    const packet = await loadPacket(db)
    if (packet?.day === today) await db.settings.put({ key: KEY, value: packetSchema.parse({ ...packet, events }) })
  })
}
