import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { db as appDb, type DailyDB } from '../games/db'
import { mondayOf, type Day } from '../lib/days'

/** Jour où la question de la semaine a été retournée. Seule trace gardée : aucune réponse n'est demandée. */
const KEY = 'question'
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export async function markFlipped(db: DailyDB, today: Day): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const saved = daySchema.safeParse((await db.settings.get(KEY))?.value)
    if (saved.success && saved.data >= mondayOf(today)) return
    await db.settings.put({ key: KEY, value: today })
  })
}

/** Vrai si la question a été retournée plus tôt dans la semaine. Pas le jour même : la carte bougerait pendant la lecture. */
export async function wasFlipped(db: DailyDB, today: Day): Promise<boolean> {
  const saved = daySchema.safeParse((await db.settings.get(KEY))?.value)
  return saved.success && saved.data >= mondayOf(today) && saved.data < today
}

export const useWasFlipped = (today: Day) => useLiveQuery(() => wasFlipped(appDb, today), [today])
