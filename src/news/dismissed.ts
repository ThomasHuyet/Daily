import { useLiveQuery } from 'dexie-react-hooks'
import { z } from 'zod'
import { db as appDb, type DailyDB } from '../games/db'
import { articleOf, sameStory, titleWords, type Subject } from './subjects'

/** Durée pendant laquelle une actualité écartée reste masquée : un mois, comme les articles gardés. */
const HIDDEN_DAYS = 31
const DAY_MS = 86_400_000
const MAX_DISMISSED = 1000

/** Une carte écartée avec « Ça ne me plaît pas ». */
export const dismissedItemSchema = z.object({
  /** Article principal de la carte : il identifie l'entrée. */
  link: z.string().max(2000),
  title: z.string().max(300),
  source: z.string().max(80),
  topic: z.string().max(40),
  /** Autres articles de la carte, masqués avec elle. */
  others: z.array(z.string().max(2000)).max(50),
  /** « carte » : elle seule. « sujet » : toute la même actualité. « media » : le média a aussi été retiré des sources. */
  reason: z.enum(['carte', 'sujet', 'media']),
  at: z.iso.datetime({ offset: true }),
})
export const dismissedSchema = z.array(dismissedItemSchema).max(MAX_DISMISSED)
export type DismissedItem = z.infer<typeof dismissedItemSchema>

const KEY = 'dismissed'

/** Cartes écartées, la plus récente d'abord. Les anciennes restent, pour le bilan de la page Moi. */
export async function loadDismissed(db: DailyDB): Promise<DismissedItem[]> {
  const parsed = dismissedSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : []
}

export async function saveDismissed(db: DailyDB, items: readonly DismissedItem[]): Promise<void> {
  await db.settings.put({ key: KEY, value: dismissedSchema.parse(items.slice(0, MAX_DISMISSED)) })
}

export const useDismissed = () => useLiveQuery(() => loadDismissed(appDb), [])

export function itemOf({ lead, articles }: Subject, now = new Date()): DismissedItem {
  const link = articleOf(lead)
  const others = articles.map(articleOf).filter((l) => l !== link)
  return { link, title: lead.title, source: lead.source, topic: lead.topic, others: others.slice(0, 50), reason: 'carte', at: now.toISOString() }
}

/** Vrai si l'entrée masque encore quelque chose. */
export const isActive = (item: DismissedItem, now = new Date()) => Date.parse(item.at) >= now.getTime() - HIDDEN_DAYS * DAY_MS

/** Dit si un article est masqué. La même actualité se reconnaît aux mots du titre, comme pour regrouper les articles. */
export function hiddenBy(items: readonly DismissedItem[], now = new Date()): (h: { link: string; title: string }) => boolean {
  const active = items.filter((item) => isActive(item, now))
  const links = new Set(active.flatMap((item) => [item.link, ...item.others]))
  const stories = active.filter((item) => item.reason === 'sujet').map((item) => titleWords(item.title))
  return (h) => {
    if (links.has(articleOf(h))) return true
    if (stories.length === 0) return false
    const words = titleWords(h.title)
    return stories.some((story) => sameStory(story, words))
  }
}

export interface Tally {
  name: string
  kept: number
  dismissed: number
}

/** Cartes gardées (en favori) et écartées, par valeur de `field`, la plus fréquente d'abord. */
export function tally(kept: readonly { source: string; topic?: string }[], dismissed: readonly DismissedItem[], field: 'source' | 'topic'): Tally[] {
  const rows = new Map<string, Tally>()
  const row = (name: string) => rows.get(name) ?? rows.set(name, { name, kept: 0, dismissed: 0 }).get(name)!
  // Les favoris d'avant ce bouton n'ont pas de thème enregistré.
  for (const f of kept) if (f[field]) row(f[field]).kept++
  for (const d of dismissed) row(d[field]).dismissed++
  return [...rows.values()].sort((a, b) => b.kept + b.dismissed - (a.kept + a.dismissed) || a.name.localeCompare(b.name))
}
