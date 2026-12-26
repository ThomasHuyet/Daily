import { z } from 'zod'

/** Repère d'une fiche : qui est la personne (ou la chose) dont parle le sujet, d'après Wikipédia. */
export const referenceSchema = z.object({
  title: z.string().min(1).max(120),
  text: z.string().min(1).max(320),
  url: z.url({ protocol: /^https$/, hostname: /^fr\.wikipedia\.org$/ }),
})
export type Reference = z.infer<typeof referenceSchema>
export const referenceResponseSchema = z.object({ reference: referenceSchema.nullable() })

/** Un nom, et rien d'autre : lettres, espaces, apostrophes, tirets. */
export const isName = (value: string) => /^[\p{L}][\p{L} ’'-]{2,59}$/u.test(value)

/** Première phrase, puis la suivante si le tout reste court. Les points d'initiales ou d'abréviations ne coupent pas. */
function opening(text: string): string {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[\p{Ll}\d)»]{3}\.) (?=\p{Lu})/u)
  const [first = '', second = ''] = sentences
  const both = second ? `${first} ${second}` : first
  const kept = both.length <= 320 ? both : first
  return kept.length <= 320 ? kept : `${kept.slice(0, 319).trimEnd()}…`
}

/** Lit le résumé d'une page Wikipédia. Rien pour une page d'homonymie, ou si la page trouvée porte un autre nom. */
export function parseReference(json: unknown, name: string): Reference | null {
  const page = json as { type?: unknown; title?: unknown; extract?: unknown; content_urls?: { desktop?: { page?: unknown } } } | null
  if (page?.type !== 'standard' || typeof page.title !== 'string' || typeof page.extract !== 'string') return null
  const last = name.split(' ').at(-1) ?? name
  if (!page.title.toLowerCase().includes(last.toLowerCase())) return null
  const parsed = referenceSchema.safeParse({ title: page.title, text: opening(page.extract), url: page.content_urls?.desktop?.page })
  return parsed.success ? parsed.data : null
}
