import { z } from 'zod'

/** Un événement de « Ce jour-là », tel que la fonction serveur le renvoie à l'app. */
export const eventSchema = z.object({
  /** Négative avant notre ère. */
  year: z.number().int().min(-5000).max(3000),
  text: z.string().min(1).max(400),
  /** Article de Wikipédia lié à l'événement. */
  url: z.url({ protocol: /^https$/, hostname: /^fr\.wikipedia\.org$/ }),
})
export type HistoricEvent = z.infer<typeof eventSchema>

export const eventsResponseSchema = z.object({ events: z.array(eventSchema).max(100) })

/** Format « MM-JJ », jour qui existe (29 février compris). */
export function isMonthDay(value: string): boolean {
  if (!/^\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`2024-${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(5, 10) === value
}

/** Légendes de photo restées dans le texte : « (en orange) », « (photo) ». */
const CAPTION = /\s*\((?:en (?:orange|vert|rouge|bleu|jaune|noir|blanc|gris|rose|violet)|photo|illustration|image|ci-contre|à gauche|à droite|au centre)[^)]*\)/gi

/** Page d'une année ou d'un jour (« 1997 », « 21 novembre ») : elle n'explique pas l'événement. */
const DATE_PAGE = /\/wiki\/(\d+|\d{1,2}(er)?_[^_]+)$/

/** Lit la réponse de Wikipédia. Les entrées incomplètes sont ignorées. */
export function parseEvents(json: unknown): HistoricEvent[] {
  const list = (json as { events?: unknown })?.events
  if (!Array.isArray(list)) return []
  return list.flatMap((item: { year?: unknown; text?: unknown; pages?: { content_urls?: { desktop?: { page?: unknown } } }[] }) => {
    const text = typeof item?.text === 'string' ? item.text.replace(CAPTION, '').replace(/\s+/g, ' ').trim().replace(/\s*[;,]\.?$/, '.') : ''
    const parsed = eventSchema.safeParse({
      year: item?.year,
      text: text.charAt(0).toUpperCase() + text.slice(1),
      url: item?.pages?.map((p) => p?.content_urls?.desktop?.page).find((page) => typeof page === 'string' && !DATE_PAGE.test(page)),
    })
    return parsed.success ? [parsed.data] : []
  })
}

/**
 * Trois événements d'époques différentes : la liste, triée par année, est coupée en trois parts
 * et chacune donne son texte le plus court (il doit tenir sur une carte).
 */
export function pickEvents(events: readonly HistoricEvent[], count = 3): HistoricEvent[] {
  const sorted = [...events].sort((a, b) => a.year - b.year)
  if (sorted.length <= count) return sorted
  return Array.from({ length: count }, (_, i) => {
    const part = sorted.slice(Math.floor((i * sorted.length) / count), Math.floor(((i + 1) * sorted.length) / count))
    return part.reduce((best, e) => (e.text.length < best.text.length ? e : best))
  })
}
