import { z } from 'zod'
import { syncDayList } from '../games/dayLists'
import type { DailyDB } from '../games/db'
import { dayOf, type Day } from '../lib/days'
import { dismissedSchema } from '../news/dismissed'
import { ownFeedsSchema } from '../news/ownFeeds'
import { DEFAULT_SOURCES } from '../news/sources'
import { favoritesSchema, gamesSchema, interestsSchema, loadGames, loadSources, profileSchema, sourcesSchema, todayCardSchema, topicSettingsSchema } from './settings'

const playSchema = z.object({
  id: z.string().max(80),
  gameId: z.string().max(40),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openedAt: z.string().max(40),
  result: z.string().max(1000).optional(),
  score: z.object({ attempts: z.number().int().min(1).max(10_000).nullable(), max: z.number().int().min(1).max(20).nullable() }).optional(),
})

const dayListSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gameIds: z.array(z.string().max(40)).max(30),
})

/**
 * Fichier de sauvegarde : jeux joués, liste de jeux de chaque jour, réglages, intérêts, favoris, cartes écartées et flux ajoutés. Les autres news
 * ne sont pas sauvegardées (elles se rechargent). Les champs ajoutés depuis
 * la V1 sont facultatifs : une ancienne sauvegarde reste lisible.
 */
export const backupSchema = z.object({
  app: z.literal('daily'),
  version: z.literal(1),
  exportedAt: z.string(),
  plays: z.array(playSchema).max(50_000),
  days: z.array(dayListSchema).max(50_000).optional(),
  games: gamesSchema.optional(),
  freeGames: gamesSchema.optional(),
  multiGames: gamesSchema.optional(),
  topics: topicSettingsSchema.optional(),
  sources: sourcesSchema.optional(),
  interests: interestsSchema.optional(),
  favorites: favoritesSchema.optional(),
  today: todayCardSchema.optional(),
  dismissed: dismissedSchema.optional(),
  profile: profileSchema.optional(),
  feeds: ownFeedsSchema.optional(),
})
export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(db: DailyDB, now = new Date()): Promise<Backup> {
  const [plays, days, games, freeGames, multiGames, topics, interests, favorites, today, dismissed, profile, feeds] = await Promise.all([
    db.plays.toArray(),
    db.days.toArray(),
    ...['games', 'freeGames', 'multiGames', 'topics', 'interests', 'favorites', 'today', 'dismissed', 'profile', 'feeds'].map((key) => db.settings.get(key)),
  ])
  return backupSchema.parse({
    app: 'daily',
    version: 1,
    exportedAt: now.toISOString(),
    plays,
    days,
    games: games?.value,
    freeGames: freeGames?.value,
    multiGames: multiGames?.value,
    topics: topics?.value,
    sources: await loadSources(db),
    interests: interests?.value,
    favorites: favorites?.value,
    today: today?.value,
    dismissed: dismissed?.value,
    profile: profile?.value,
    feeds: feeds?.value,
  })
}

/** Contrôle un fichier avant import. Rien n'est écrit tant que le fichier n'est pas valide. */
export function readBackup(text: string): { ok: true; backup: Backup } | { ok: false; error: string } {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Ce fichier n’est pas un fichier JSON.' }
  }
  const parsed = backupSchema.safeParse(json)
  return parsed.success ? { ok: true, backup: parsed.data } : { ok: false, error: 'Ce fichier n’est pas une sauvegarde Daily valide.' }
}

/**
 * Remplace les jeux joués, les réglages et les favoris de l'appareil par ceux de la sauvegarde.
 * Une ancienne sauvegarde ne contient pas la liste de chaque jour : seul le jour en cours est repris.
 */
export async function importBackup(db: DailyDB, backup: Backup, today: Day = dayOf()): Promise<void> {
  await db.transaction('rw', db.plays, db.days, db.settings, db.editions, async () => {
    // Le code d'invitation appartient à l'appareil, pas à la sauvegarde.
    const code = await db.settings.get('feedsCode')
    await db.plays.clear()
    await db.plays.bulkAdd(backup.plays)
    await db.days.clear()
    if (backup.days) await db.days.bulkPut(backup.days)
    await db.settings.clear()
    if (code) await db.settings.put(code)
    if (backup.games) await db.settings.put({ key: 'games', value: backup.games })
    if (backup.freeGames) await db.settings.put({ key: 'freeGames', value: backup.freeGames })
    if (backup.multiGames) await db.settings.put({ key: 'multiGames', value: backup.multiGames })
    if (backup.topics) await db.settings.put({ key: 'topics', value: backup.topics })
    // Une sauvegarde sans ce choix date d'avant : les médias par défaut sont activés.
    await db.settings.put({ key: 'sources', value: backup.sources ?? [...DEFAULT_SOURCES] })
    await db.editions.clear()
    if (backup.interests) await db.settings.put({ key: 'interests', value: backup.interests })
    if (backup.favorites) await db.settings.put({ key: 'favorites', value: backup.favorites })
    if (backup.dismissed) await db.settings.put({ key: 'dismissed', value: backup.dismissed })
    if (backup.profile) await db.settings.put({ key: 'profile', value: backup.profile })
    if (backup.feeds) await db.settings.put({ key: 'feeds', value: backup.feeds })
    if (backup.today) await db.settings.put({ key: 'today', value: backup.today })
    if (!backup.days) await syncDayList(db, today, (await loadGames(db)).map((g) => g.id))
  })
}
