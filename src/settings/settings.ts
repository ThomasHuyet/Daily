import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { DEFAULT_GAMES, type Game } from '../games/catalog'
import { db as appDb, type DailyDB } from '../games/db'
import { TOPICS, type Topic } from '../news/sources'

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
  return parsed.success ? parsed.data : [...DEFAULT_GAMES]
}

export async function saveGames(db: DailyDB, games: Game[]): Promise<void> {
  await db.settings.put({ key: 'games', value: gamesSchema.parse(games) })
}

/** Réglage de chaque sujet de la V1 ; un sujet sans réglage est suivi, sans mot-clé. */
export async function loadTopicSettings(db: DailyDB): Promise<(Topic & TopicSetting)[]> {
  const parsed = topicSettingsSchema.safeParse((await db.settings.get('topics'))?.value)
  const saved = new Map((parsed.success ? parsed.data : []).map((t) => [t.id, t]))
  return TOPICS.map((t) => ({ ...t, followed: true, keywords: [], ...saved.get(t.id), id: t.id }))
}

export async function saveTopicSettings(db: DailyDB, topics: TopicSetting[]): Promise<void> {
  await db.settings.put({ key: 'topics', value: topicSettingsSchema.parse(topics.map(({ id, followed, keywords }) => ({ id, followed, keywords }))) })
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Vrai si le titre ou le résumé contient un des mots-clés (sans tenir compte des accents ni de la casse). */
export function matchesKeywords(text: string, keywords: readonly string[]): boolean {
  if (keywords.length === 0) return true
  const haystack = fold(text)
  return keywords.some((k) => haystack.includes(fold(k)))
}

/** Identifiant d'un nouveau jeu, tiré de son nom et unique dans la liste. */
export function newGameId(name: string, games: readonly Game[]): string {
  const base = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'jeu'
  let id = base
  for (let i = 2; games.some((g) => g.id === id); i++) id = `${base}-${i}`
  return id
}

export const useGames = () => useLiveQuery(() => loadGames(appDb), [])
export const useTopicSettings = () => useLiveQuery(() => loadTopicSettings(appDb), [])
