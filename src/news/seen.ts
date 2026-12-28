import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef } from 'react'
import { z } from 'zod'
import { db as appDb, type DailyDB } from '../games/db'
import { addDays, dayOf, type Day } from '../lib/days'
import { KEEP_DAYS } from './store'
import { articleOf } from './subjects'

/** Une carte affichée au moins une fois, avec le premier jour où elle l'a été. */
const seenSchema = z.array(z.object({ link: z.string().max(2000), day: z.string() }))

const KEY = 'seen'
/** Temps à l'écran, en millisecondes, à partir duquel une carte compte comme vue : passer devant en défilant ne suffit pas. */
export const SEEN_AFTER = 1000

async function loadSeen(db: DailyDB) {
  const parsed = seenSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : []
}

/** Note qu'une carte a été affichée. Seul le premier jour compte ; les articles trop anciens pour revenir sont oubliés. */
export async function markSeen(db: DailyDB, link: string, today: Day = dayOf()): Promise<void> {
  const article = articleOf({ link })
  await db.transaction('rw', db.settings, async () => {
    const seen = await loadSeen(db)
    if (seen.some((s) => s.link === article)) return
    const oldest = addDays(today, -KEEP_DAYS)
    await db.settings.put({ key: KEY, value: seenSchema.parse([...seen.filter((s) => s.day >= oldest), { link: article, day: today }]) })
  })
}

/** Articles des cartes affichées un jour précédent. Celles du jour n'y sont pas : l'ordre ne bouge pas pendant la lecture. */
export async function seenBefore(db: DailyDB, today: Day): Promise<Set<string>> {
  return new Set((await loadSeen(db)).filter((s) => s.day < today).map((s) => s.link))
}

export const useSeenBefore = (today: Day) => useLiveQuery(() => seenBefore(appDb, today), [today])

/** À poser sur une carte : la note comme vue dès qu'elle est restée affichée assez longtemps. */
export function useMarkSeen<T extends Element>(link: string) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!ref.current) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer)
        if (entry?.isIntersecting) timer = setTimeout(() => void markSeen(appDb, link), SEEN_AFTER)
      },
      { threshold: 0.6 },
    )
    observer.observe(ref.current)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [link])
  return ref
}
