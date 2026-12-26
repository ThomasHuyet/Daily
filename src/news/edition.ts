import type { Headline } from './headline'

export const EDITION_SIZE = 5
const DAY_MS = 86_400_000

/** Clé de doublon : le même titre repris par deux médias ne compte qu'une fois. */
const key = (h: Headline) =>
  h.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Titres des dernières 24 h (ou des `days` derniers jours), du plus récent au plus ancien, sans doublon. */
export function recentHeadlines(headlines: readonly Headline[], now = new Date(), days = 1): Headline[] {
  const since = now.getTime() - days * DAY_MS
  const seenLinks = new Set<string>()
  const seenTitles = new Set<string>()
  return [...headlines]
    .filter((h) => {
      const t = new Date(h.publishedAt).getTime()
      return t >= since && t <= now.getTime() + 5 * 60_000
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((h) => {
      const k = key(h)
      if (seenLinks.has(h.link) || seenTitles.has(k)) return false
      seenLinks.add(h.link)
      seenTitles.add(k)
      return true
    })
}
