/**
 * « Mes flux » : les flux que l'utilisateur ajoute lui-même, pour lui seul et sur cet appareil.
 *
 * L'app n'en propose aucun et n'en cite aucun : les conditions de certains médias réservent
 * leurs flux à l'usage personnel.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { db as appDb, type DailyDB } from '../games/db'
import { loadSources, loadTopicSettings, saveSources, saveTopicSettings } from '../settings/settings'
import { feedErrorSchema, feedResponseSchema, type FeedError, type FeedResponse } from './headline'
import { isCovered, mediaOf, TOPICS } from './sources'

export const MAX_FEEDS = 10

export const ownFeedSchema = z.object({
  url: z.url({ protocol: /^https$/ }).max(2_000),
  /** Nom affiché sur les cartes, et `source` de ses articles. */
  name: z.string().trim().min(1).max(80),
  topic: z.string().refine((id) => TOPICS.some((t) => t.id === id)),
  paused: z.boolean(),
})
export const ownFeedsSchema = z.array(ownFeedSchema).max(MAX_FEEDS)
export type OwnFeed = z.infer<typeof ownFeedSchema>

const KEY = 'feeds'
const CODE_KEY = 'feedsCode'

export async function loadFeeds(db: DailyDB): Promise<OwnFeed[]> {
  const parsed = ownFeedsSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : []
}

/** Code d'invitation donné par Thomas, gardé sur l'appareil. Il n'est pas dans la sauvegarde : ce fichier peut circuler. */
export async function loadCode(db: DailyDB): Promise<string> {
  const value = (await db.settings.get(CODE_KEY))?.value
  return typeof value === 'string' ? value : ''
}

/** Enregistre le code et fait relire les thèmes des flux ajoutés, qu'un ancien code pouvait bloquer. */
export async function saveCode(db: DailyDB, code: string): Promise<void> {
  await db.transaction('rw', db.settings, db.editions, async () => {
    await db.settings.put({ key: CODE_KEY, value: code.trim() })
    await db.editions.bulkDelete((await loadFeeds(db)).map((f) => f.topic))
  })
}

export const forgetCode = (db: DailyDB): Promise<void> => db.settings.delete(CODE_KEY)

/** Phrase pour chaque échec, avec ce que l'utilisateur peut faire. */
export const FEED_ERRORS: Record<FeedError | 'reseau', string> = {
  adresse: 'Cette adresse ne convient pas. Colle l’adresse complète du flux, en https://',
  introuvable: 'Rien à cette adresse, ou le site ne répond pas. Vérifie l’adresse, puis réessaie.',
  refus: 'Ce site refuse que Daily lise son flux. Essaie un autre média.',
  'trop-lourd': 'Ce fichier est trop lourd pour être un flux d’actualités.',
  page: 'C’est une page web, pas un flux. Cherche « RSS » en bas du site du média, et copie l’adresse de ce lien.',
  'trop-d-appels': 'Trop d’essais à la suite. Réessaie dans dix minutes.',
  code: 'Ce code d’invitation n’est pas le bon. Vérifie-le auprès de la personne qui t’a envoyé Daily.',
  reseau: 'Impossible de joindre le serveur. Vérifie ta connexion, puis réessaie.',
}

export class FeedReadError extends Error {
  /** Vrai si le serveur a refusé le code d'invitation. */
  readonly badCode: boolean
  constructor(failure: keyof typeof FEED_ERRORS) {
    super(FEED_ERRORS[failure])
    this.badCode = failure === 'code'
  }
}

export type FeedFetcher = (url: string, code: string) => Promise<FeedResponse>

/** Lit un flux par notre serveur. L'erreur levée porte la phrase à afficher. */
export const fetchFeed: FeedFetcher = async (url, code) => {
  let response: Response
  try {
    response = await fetch('/api/flux', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, code }) })
  } catch {
    throw new FeedReadError('reseau')
  }
  const body: unknown = await response.json().catch(() => undefined)
  const read = feedResponseSchema.safeParse(body)
  if (response.ok && read.success) return read.data
  const failure = feedErrorSchema.safeParse(body)
  throw new FeedReadError(failure.success ? failure.data.error : 'reseau')
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Ajoute un flux et suit son thème. Renvoie la phrase d'erreur si le flux ne peut pas être ajouté. */
export async function addFeed(db: DailyDB, feed: Pick<OwnFeed, 'url' | 'name' | 'topic'>): Promise<string | undefined> {
  return db.transaction('rw', db.settings, db.editions, async () => {
    const feeds = await loadFeeds(db)
    if (feeds.length >= MAX_FEEDS) return `Tu as déjà ${MAX_FEEDS} flux. Retires-en un pour en ajouter un autre.`
    if (feeds.some((f) => f.url === feed.url)) return 'Ce flux est déjà dans ta liste.'
    // Le nom sert à reconnaître les articles d'un média : deux sources ne peuvent pas le partager.
    if (mediaOf(feed.name.trim()) || feeds.some((f) => sameName(f.name, feed.name))) return 'Une de tes sources porte déjà ce nom. Choisis-en un autre.'
    const parsed = ownFeedSchema.safeParse({ ...feed, paused: false })
    if (!parsed.success) return 'Donne un nom et un thème à ce flux.'
    await db.settings.put({ key: KEY, value: [...feeds, parsed.data] })
    const topics = await loadTopicSettings(db)
    if (topics.some((t) => t.id === feed.topic && !t.followed)) await saveTopicSettings(db, topics.map((t) => (t.id === feed.topic ? { ...t, followed: true } : t)))
    await db.editions.delete(feed.topic)
    return undefined
  })
}

/** Met en pause ou relance un flux. En pause, ses articles sont masqués et il n'est plus lu. */
export async function pauseFeed(db: DailyDB, url: string, paused: boolean): Promise<void> {
  await db.transaction('rw', db.settings, db.editions, async () => {
    const feeds = await loadFeeds(db)
    const feed = feeds.find((f) => f.url === url)
    if (!feed) return
    await db.settings.put({ key: KEY, value: feeds.map((f) => (f === feed ? { ...f, paused } : f)) })
    await db.editions.delete(feed.topic)
  })
}

/** Retire un flux et efface ses articles. Les favoris restent : ils sont gardés à part. */
export async function removeFeed(db: DailyDB, url: string): Promise<void> {
  await db.transaction('rw', db.settings, db.editions, db.headlines, async () => {
    const feeds = await loadFeeds(db)
    const feed = feeds.find((f) => f.url === url)
    if (!feed) return
    await db.settings.put({ key: KEY, value: feeds.filter((f) => f !== feed) })
    await db.headlines.filter((h) => h.source === feed.name).delete()
    await db.editions.delete(feed.topic)
  })
}

/** Tout ce que l'utilisateur lit : les médias cochés et ses flux actifs. */
export interface Reading {
  /** Noms des sources, comme dans `source` des articles. */
  sources: string[]
  /** Vrai si au moins une de ces sources alimente le thème. */
  covers: (topicId: string) => boolean
}

export async function loadReading(db: DailyDB): Promise<Reading> {
  // Lus ensemble, exprès : l'un après l'autre, Dexie perd le fil des requêtes suivantes et l'écran ne se met plus à jour.
  const [medias, all] = await Promise.all([loadSources(db), loadFeeds(db)])
  const feeds = all.filter((f) => !f.paused)
  return {
    sources: [...medias, ...feeds.map((f) => f.name)],
    covers: (id) => isCovered(id, medias) || feeds.some((f) => f.topic === id),
  }
}

/** Coupe une source (« Ce média ») ou la remet : un média se décoche, un flux ajouté se met en pause. */
export async function setSourceOn(db: DailyDB, name: string, on: boolean): Promise<void> {
  const feed = (await loadFeeds(db)).find((f) => f.name === name)
  if (feed) return pauseFeed(db, feed.url, !on)
  const sources = await loadSources(db)
  if (sources.includes(name) !== on) await saveSources(db, on ? [...sources, name] : sources.filter((s) => s !== name))
}

export const useCode = () => useLiveQuery(() => loadCode(appDb), [])
export const useFeeds = () => useLiveQuery(() => loadFeeds(appDb), [])
export const useReading = () => useLiveQuery(() => loadReading(appDb), [])
