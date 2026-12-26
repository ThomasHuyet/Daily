import { z } from 'zod'
import { eventSchema, eventsResponseSchema, pickEvents, type HistoricEvent } from '../events/event'
import type { DailyDB, StoredHeadline } from '../games/db'
import type { Day } from '../lib/days'
import { headlineSchema } from '../news/headline'
import { hiddenBy, loadDismissed } from '../news/dismissed'
import { favoredSources, homeThemes } from '../news/profiles'
import { loadReading } from '../news/ownFeeds'
import { headlinesSince, KEEP_DAYS, WEEK } from '../news/store'
import { articleOf } from '../news/subjects'
import { loadProfile, loadTopicSettings, matchesKeywords } from '../settings/settings'
import { NEWS_CARDS, selectNews } from './select'

/** Un mois de paquets : au-delà, un article est trop ancien pour revenir. */
const MAX_SERVED = NEWS_CARDS * KEEP_DAYS

const storedNewsSchema = headlineSchema.extend({ id: z.string(), topic: z.string(), day: z.string(), read: z.boolean(), readDay: z.string().optional() })
const packetSchema = z.object({
  day: z.string(),
  news: z.array(storedNewsSchema).max(NEWS_CARDS),
  events: z.array(eventSchema).max(3),
  /** News du paquet d'avant, pour ne pas les resservir le lendemain. */
  previous: z.array(storedNewsSchema).max(NEWS_CARDS),
  /** Articles de tous les paquets d'avant, du plus ancien au plus récent. Absent des paquets enregistrés avant cette règle. */
  served: z.array(z.string().max(2000)).max(MAX_SERVED).default([]),
})
/** Paquet du jour, gardé tel quel : il ne change pas d'une ouverture à l'autre et se lit hors ligne. */
export type Packet = z.infer<typeof packetSchema>

const KEY = 'packet'

export async function loadPacket(db: DailyDB): Promise<Packet | null> {
  const parsed = packetSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : null
}

/** Remet un paquet tel qu'il était (« Annuler »), s'il est bien celui affiché. */
export async function restorePacket(db: DailyDB, packet: Packet): Promise<void> {
  const current = await loadPacket(db)
  if (current?.day === packet.day) await db.settings.put({ key: KEY, value: packetSchema.parse({ ...packet, events: current.events }) })
}

/** Vide les news du paquet pour le recomposer (changement de profil) ; « Ce jour-là » reste. */
export async function clearNews(db: DailyDB, packet: Packet): Promise<void> {
  await db.settings.put({ key: KEY, value: { ...packet, news: [] } })
}

/**
 * Compose le paquet du jour, ou complète celui du jour s'il lui manque des cartes. Une carte écartée, ou
 * dont le média n'est plus choisi, laisse sa place à une autre.
 */
export async function preparePacket(db: DailyDB, today: Day, now = new Date()): Promise<void> {
  await db.transaction('rw', db.settings, db.headlines, async () => {
    const saved = await loadPacket(db)
    const current = saved?.day === today ? saved : null
    const hidden = hiddenBy(await loadDismissed(db), now)
    const { sources } = await loadReading(db)
    const slots = current?.news.map((h) => (sources.includes(h.source) && !hidden(h) ? h : null)) ?? []
    const kept = slots.filter((h) => h !== null)
    if (kept.length === NEWS_CARDS) return
    const topics = (await loadTopicSettings(db)).filter((t) => t.followed)
    const headlines = (await headlinesSince(db, WEEK, now)).filter((h) => {
      const topic = topics.find((t) => t.id === h.topic)
      return !topic || matchesKeywords(`${h.title} ${h.summary}`, topic.keywords)
    })
    const previous = current ? current.previous : (saved?.news ?? [])
    const served = current ? current.served : [...new Set([...(saved?.served ?? []), ...[...(saved?.previous ?? []), ...previous].map(articleOf)])].slice(-MAX_SERVED)
    const choice = await loadProfile(db)
    const followed = topics.map((t) => t.id)
    const options = { now, topics: followed, themes: homeThemes(choice, followed), favored: favoredSources(choice), served }
    // Le sujet du jour écarté est remplacé par un autre sujet très repris, pas par une carte quelconque.
    const lead = slots[0] === null ? selectNews(headlines, { ...options, previous: [...previous, ...kept] })[0] : undefined
    const start = lead ? [lead, ...kept] : kept
    const added = selectNews(headlines, { ...options, keep: start, previous }).slice(start.length)
    // Chaque remplaçante prend la place de la carte partie : les autres ne bougent pas.
    const news: StoredHeadline[] = [...slots.map((h, i) => h ?? (i === 0 && lead ? lead : added.shift())), ...added].flatMap((h) => h ?? [])
    // Rien à montrer (premier lancement hors ligne, par exemple) : le paquet précédent reste lisible.
    // Si tout a déjà été servi, le paquet du jour est vide et la page le dit.
    if (news.length === 0 && !current && !headlines.some((h) => served.includes(articleOf(h)))) return
    await db.settings.put({ key: KEY, value: packetSchema.parse({ day: today, news, events: current?.events ?? [], previous, served }) })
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
