import { XMLParser } from 'fast-xml-parser'
import { headlineSchema, type Headline } from './headline.js'
import { usefulPoints } from './points.js'
import type { Feed } from './sources.js'

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  // Pas d'entités personnalisées : un flux piégé ne peut pas faire gonfler le texte.
  processEntities: true,
  htmlEntities: true,
})

const asArray = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value])

/** Texte d'un champ XML, qu'il soit simple, en CDATA ou avec attributs. */
function text(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && '#text' in value) return String((value as { '#text': unknown })['#text'])
  return ''
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Décode les entités HTML courantes (souvent laissées dans les CDATA des flux). */
function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match
    }
    return NAMED[code.toLowerCase()] ?? match
  })
}

/**
 * Retire les balises HTML et réduit les espaces : on n'affiche jamais le HTML d'un flux.
 * Le texte obtenu est affiché comme du texte par React, jamais interprété comme du HTML.
 * Un exposant reste collé à son mot (« 1er »).
 * `inPlaceOfTags` vide garde la ponctuation collée au mot, pour une phrase reprise mot pour mot.
 */
export function plain(html: string, max: number, inPlaceOfTags = ' '): string {
  const stripped = decodeEntities(html.replace(/<[^>]*>/g, (tag) => (/^<\/?sup\b/i.test(tag) ? '' : inPlaceOfTags))).replace(/\s+/g, ' ').trim()
  return stripped.length > max ? `${stripped.slice(0, max - 1).trimEnd()}…` : stripped
}

/** Introduction seule : certains flux (Basta!, Global Voices) ajoutent après elle des liens ou des mots-clés. */
function intro(html: string): string {
  return /<p[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1] ?? html
}

/** Phrases de l'encadré « L'essentiel », que The Conversation place en tête de ses articles. Vide sans cet encadré. */
function keyPoints(html: string): string[] {
  const box = /L.ESSENTIEL<\/strong>\s*<\/p>\s*<ul>([\s\S]*?)<\/ul>/.exec(html.slice(0, 6_000))?.[1]
  if (!box) return []
  return [...box.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1] ?? '', 1_000, ''))
}

function atomLink(value: unknown): string {
  const links = asArray(value as Record<string, string> | Record<string, string>[])
  const alternate = links.find((l) => typeof l === 'object' && (!l.rel || l.rel === 'alternate')) ?? links[0]
  return typeof alternate === 'object' ? (alternate.href ?? '') : text(alternate)
}

/** Nom de l'auteur, sans « La Rédaction », l'administration qui publie Service Public, ni les identifiants de connexion que certains flux donnent à la place (« jdupont »). */
function authorName(value: string): string | undefined {
  const name = plain(value, 120)
  return /^(la r[ée]daction|direction de l.information l[ée]gale et administrative)$/i.test(name) || /^[\p{Ll}\d._-]+$/u.test(name) ? undefined : name || undefined
}

/** Lit un flux RSS 2.0 ou Atom. Les entrées incomplètes ou invalides sont ignorées. */
export function parseFeed(xml: string, feed: Feed): Headline[] {
  const doc = parser.parse(xml) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const rssItems = asArray(doc.rss?.channel?.item)
  const atomEntries = asArray(doc.feed?.entry)

  const raw = [
    ...rssItems.map((item) => ({
      title: text(item.title),
      link: text(item.link) || text(item.guid),
      summary: text(item.description) || text(item['dc:description']),
      author: text(asArray(item['dc:creator'])[0]),
      content: '',
      subjects: asArray(item['dc:subject']).map(text).join(', '),
      date: text(item.pubDate) || text(item['dc:date']),
    })),
    ...atomEntries.map((entry) => ({
      title: text(entry.title),
      link: atomLink(entry.link),
      summary: text(entry.summary) || text(entry.content),
      author: asArray(entry.author).map((a) => text(a?.name)).filter(Boolean).join(', '),
      content: text(entry.content),
      subjects: '',
      date: text(entry.published) || text(entry.updated),
    })),
  ]

  return raw.flatMap((item) => {
    if (feed.accepts && !feed.accepts(`${plain(item.title, 300)}, ${plain(item.subjects, 300)}`, item.link.trim())) return []
    const date = new Date(item.date)
    const title = plain(item.title, 300)
    const summary = plain(intro(item.summary), 400)
    const points = usefulPoints(keyPoints(item.content), title, summary)
    const parsed = headlineSchema.safeParse({
      title,
      link: item.link.trim(),
      summary,
      publishedAt: Number.isNaN(date.getTime()) ? '' : date.toISOString(),
      source: feed.source,
      lang: feed.lang,
      author: authorName(item.author),
      ...(points.length > 0 && { points }),
    })
    return parsed.success ? [parsed.data] : []
  })
}
