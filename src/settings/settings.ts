import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { DEFAULT_GAMES, type Game } from '../games/catalog'
import { syncDayList } from '../games/dayLists'
import { db as appDb, type DailyDB } from '../games/db'
import { DEFAULT_EXTRAS, EXTRA_CATALOG, type ExtraCategory } from '../games/extras'
import { replaceRetired } from '../games/retired'
import { dayOf, type Day } from '../lib/days'
import { headlineSchema, type Headline } from '../news/headline'
import type { ProfileChoice } from '../news/profiles'
import { DEFAULT_SOURCES, MEDIAS, TOPICS, type Topic } from '../news/sources'

export const gameSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().trim().min(1, 'Donne un nom au jeu.').max(40, '40 caractères au plus.'),
  kind: z.string().trim().max(60),
  url: z.url({ protocol: /^https$/, message: 'Colle l’adresse complète du jeu, en https://' }),
})
export const gamesSchema = z.array(gameSchema).max(30)

export const topicSettingSchema = z.object({
  id: z.string(),
  followed: z.boolean(),
  /** Vide = tous les titres du sujet. Sinon, seuls les titres qui contiennent un de ces mots. */
  keywords: z.array(z.string().trim().min(1).max(40)).max(20),
})
export const topicSettingsSchema = z.array(topicSettingSchema)
export type TopicSetting = z.infer<typeof topicSettingSchema>

export async function loadGames(db: DailyDB): Promise<Game[]> {
  const parsed = gamesSchema.safeParse((await db.settings.get('games'))?.value)
  return parsed.success ? replaceRetired(parsed.data) : [...DEFAULT_GAMES]
}

/** Enregistre la liste. Elle s'applique au jour en cours s'il n'est pas bouclé, jamais aux jours passés. */
export async function saveGames(db: DailyDB, games: Game[], today: Day = dayOf()): Promise<void> {
  const value = gamesSchema.parse(games)
  await db.transaction('rw', db.plays, db.days, db.settings, async () => {
    await db.settings.put({ key: 'games', value })
    await syncDayList(db, today, value.map((g) => g.id))
  })
}

/** Clé de réglage de chaque liste. Séparée de `games` : ces jeux ne comptent pas dans la journée. */
export const EXTRA_KEYS = { free: 'freeGames', multi: 'multiGames' } as const satisfies Record<ExtraCategory, string>

/**
 * Liste « À volonté » ou « À plusieurs ». Un jeu du catalogue prend toujours sa fiche actuelle :
 * si on corrige son lien dans l'app, la liste déjà enregistrée suit.
 */
export async function loadExtraGames(db: DailyDB, category: ExtraCategory): Promise<Game[]> {
  const parsed = gamesSchema.safeParse((await db.settings.get(EXTRA_KEYS[category]))?.value)
  if (!parsed.success) return [...DEFAULT_EXTRAS[category]]
  return replaceRetired(parsed.data).map((g) => EXTRA_CATALOG[category].find((c) => c.id === g.id) ?? g)
}

export async function saveExtraGames(db: DailyDB, category: ExtraCategory, games: Game[]): Promise<void> {
  await db.settings.put({ key: EXTRA_KEYS[category], value: gamesSchema.parse(games) })
}

/**
 * Réglage de chaque sujet, dans l'ordre choisi par l'utilisateur (onglets de la page News).
 * Un sujet sans réglage est suivi, sans mot-clé, et se range à la fin.
 */
export async function loadTopicSettings(db: DailyDB): Promise<(Topic & TopicSetting)[]> {
  const parsed = topicSettingsSchema.safeParse((await db.settings.get('topics'))?.value)
  const saved = parsed.success ? parsed.data : []
  const byId = new Map(saved.map((t) => [t.id, t]))
  const rank = (id: string) => {
    const i = saved.findIndex((t) => t.id === id)
    return i === -1 ? saved.length + TOPICS.findIndex((t) => t.id === id) : i
  }
  return TOPICS.map((t) => ({ ...t, followed: true, keywords: [], ...byId.get(t.id), id: t.id })).sort((a, b) => rank(a.id) - rank(b.id))
}

export async function saveTopicSettings(db: DailyDB, topics: TopicSetting[]): Promise<void> {
  await db.settings.put({ key: 'topics', value: topicSettingsSchema.parse(topics.map(({ id, followed, keywords }) => ({ id, followed, keywords }))) })
}

/** Profil de la page Aujourd'hui (voir src/news/profiles.ts). */
export const profileSchema = z.object({ profiles: z.array(z.string().max(40)).max(10), topics: z.array(z.string().max(40)).max(20) })

export async function loadProfile(db: DailyDB): Promise<ProfileChoice> {
  const parsed = profileSchema.safeParse((await db.settings.get('profile'))?.value)
  return parsed.success ? parsed.data : { profiles: [], topics: [] }
}

export async function saveProfile(db: DailyDB, choice: ProfileChoice): Promise<void> {
  await db.settings.put({ key: 'profile', value: profileSchema.parse(choice) })
}

/** Médias choisis (« Choisir mes sources »). */
export const sourcesSchema = z.array(z.string().max(80)).max(50)

/**
 * Médias choisis, parmi ceux que Daily lit encore. Si tous ceux de l'appareil ont été retirés de Daily,
 * les médias par défaut les remplacent ; un choix vide (tout décoché) reste vide.
 */
export async function loadSources(db: DailyDB): Promise<string[]> {
  const parsed = sourcesSchema.safeParse((await db.settings.get('sources'))?.value)
  const chosen = parsed.success ? parsed.data : DEFAULT_SOURCES
  const available = MEDIAS.map((m) => m.name)
  const kept = available.filter((name) => chosen.includes(name))
  return kept.length === 0 && chosen.length > 0 ? available.filter((name) => DEFAULT_SOURCES.includes(name)) : kept
}

/** Enregistre le choix ; les flux seront relus au prochain chargement, avec les nouveaux médias. */
export async function saveSources(db: DailyDB, sources: readonly string[]): Promise<void> {
  await db.transaction('rw', db.settings, db.editions, async () => {
    await db.settings.put({ key: 'sources', value: sourcesSchema.parse(sources) })
    await db.editions.clear()
  })
}

/** Intérêts : mots-clés cherchés dans tous les sujets (onglet « Mes intérêts »). */
export const interestsSchema = z.array(z.string().trim().min(1).max(40)).max(20)

export async function loadInterests(db: DailyDB): Promise<string[]> {
  const parsed = interestsSchema.safeParse((await db.settings.get('interests'))?.value)
  return parsed.success ? parsed.data : []
}

export async function saveInterests(db: DailyDB, interests: string[]): Promise<void> {
  await db.settings.put({ key: 'interests', value: interestsSchema.parse([...new Set(interests.map((k) => k.trim()).filter(Boolean))]) })
}

/** Un titre mis en favori : gardé jusqu'à ce qu'on le retire, au lieu des 31 jours des autres titres. */
export const favoriteSchema = headlineSchema.omit({ summary: true }).extend({ savedAt: z.iso.datetime({ offset: true }), topic: z.string().max(40).optional() })
export type Favorite = z.infer<typeof favoriteSchema>
export const favoritesSchema = z.array(favoriteSchema).max(1000)

export async function loadFavorites(db: DailyDB): Promise<Favorite[]> {
  const parsed = favoritesSchema.safeParse((await db.settings.get('favorites'))?.value)
  return parsed.success ? parsed.data : []
}

/** Ajoute le titre aux favoris (en tête), ou l'en retire s'il y est déjà. Un article = son lien. */
export async function toggleFavorite(db: DailyDB, headline: Omit<Headline, 'summary'> & { topic?: string }, now = new Date()): Promise<void> {
  const favorites = await loadFavorites(db)
  const next = favorites.some((f) => f.link === headline.link)
    ? favorites.filter((f) => f.link !== headline.link)
    : [{ title: headline.title, link: headline.link, publishedAt: headline.publishedAt, source: headline.source, lang: headline.lang, topic: headline.topic, savedAt: now.toISOString() }, ...favorites]
  await db.settings.put({ key: 'favorites', value: favoritesSchema.parse(next) })
}

/** Cartes « citation », « geste utile » et « question de la semaine » de la page Aujourd'hui : lesquelles afficher. */
export const todayCardSchema = z.object({ quote: z.boolean(), fact: z.boolean(), /** Absent des réglages et sauvegardes d'avant la question : affichée. */ question: z.boolean().default(true) })
export type TodayCardSetting = z.infer<typeof todayCardSchema>

export async function loadTodayCard(db: DailyDB): Promise<TodayCardSetting> {
  const parsed = todayCardSchema.safeParse((await db.settings.get('today'))?.value)
  return parsed.success ? parsed.data : { quote: true, fact: true, question: true }
}

export async function saveTodayCard(db: DailyDB, setting: TodayCardSetting): Promise<void> {
  await db.settings.put({ key: 'today', value: todayCardSchema.parse(setting) })
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Vrai si le titre ou le résumé contient un des mots-clés, en mot entier (pluriel en -s ou -x
 * accepté), sans tenir compte des accents ni de la casse : « IA » trouve « l’IA » mais pas « média ».
 */
export function matchesKeywords(text: string, keywords: readonly string[]): boolean {
  if (keywords.length === 0) return true
  const haystack = fold(text)
  return keywords.some((k) => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(fold(k.trim()))}[sx]?($|[^\\p{L}\\p{N}])`, 'u').test(haystack))
}

/** Identifiant d'un nouveau jeu, tiré de son nom et unique dans la liste. */
export function newGameId(name: string, takenIds: readonly string[]): string {
  const base = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'jeu'
  let id = base
  for (let i = 2; takenIds.includes(id); i++) id = `${base}-${i}`
  return id
}

export const useGames = () => useLiveQuery(() => loadGames(appDb), [])
export const useExtraGames = (category: ExtraCategory) => useLiveQuery(() => loadExtraGames(appDb, category), [category])
export const useTopicSettings = () => useLiveQuery(() => loadTopicSettings(appDb), [])
export const useProfile = () => useLiveQuery(() => loadProfile(appDb), [])
export const useSources = () => useLiveQuery(() => loadSources(appDb), [])
export const useInterests = () => useLiveQuery(() => loadInterests(appDb), [])
export const useTodayCard = () => useLiveQuery(() => loadTodayCard(appDb), [])
export const useFavorites = () => useLiveQuery(() => loadFavorites(appDb), [])
