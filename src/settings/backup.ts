import { z } from 'zod'
import type { DailyDB } from '../games/db'
import { gamesSchema, topicSettingsSchema } from './settings'

const playSchema = z.object({
  id: z.string().max(80),
  gameId: z.string().max(40),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openedAt: z.string().max(40),
  result: z.string().max(1000).optional(),
  score: z.object({ attempts: z.number().int().min(1).max(10_000).nullable(), max: z.number().int().min(1).max(20).nullable() }).optional(),
})

/** Fichier de sauvegarde : jeux joués et réglages. Les news ne sont pas sauvegardées (elles se rechargent). */
export const backupSchema = z.object({
  app: z.literal('daily'),
  version: z.literal(1),
  exportedAt: z.string(),
  plays: z.array(playSchema).max(50_000),
  games: gamesSchema.optional(),
  topics: topicSettingsSchema.optional(),
})
export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(db: DailyDB, now = new Date()): Promise<Backup> {
  const [plays, games, topics] = await Promise.all([db.plays.toArray(), db.settings.get('games'), db.settings.get('topics')])
  return backupSchema.parse({ app: 'daily', version: 1, exportedAt: now.toISOString(), plays, games: games?.value, topics: topics?.value })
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

/** Remplace les jeux joués et les réglages de l'appareil par ceux de la sauvegarde. */
export async function importBackup(db: DailyDB, backup: Backup): Promise<void> {
  await db.transaction('rw', db.plays, db.settings, async () => {
    await db.plays.clear()
    await db.plays.bulkAdd(backup.plays)
    await db.settings.clear()
    if (backup.games) await db.settings.put({ key: 'games', value: backup.games })
    if (backup.topics) await db.settings.put({ key: 'topics', value: backup.topics })
  })
}
