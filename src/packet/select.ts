import type { StoredHeadline } from '../games/db'
import { SUBSCRIBER_ONLY } from '../news/sources'

/** Un sujet du jour et quatre cartes « La semaine ». */
export const NEWS_CARDS = 5

const DAY_MS = 86_400_000
/** Mots trop courants dans les titres pour rapprocher deux articles. */
const COMMON = new Set(
  'apres avant avoir cette comme contre depuis entre encore etats france francais francaise francaises faire monde moins notre nouveau nouvelle plusieurs premier premiere pourquoi quand quelle selon toujours toutes annee annees jours semaine decembre janvier'.split(' '),
)
const LIVE = /^(en )?direct\b/i

/** Mots marquants d'un titre, sans accents ni majuscules. */
export function titleWords(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
  return new Set(words.filter((w) => w.length >= 5 && !COMMON.has(w)))
}

/** Deux titres parlent sans doute de la même chose s'ils partagent au moins deux mots marquants. */
function sameStory(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  let shared = 0
  for (const w of a) if (b.has(w) && ++shared === 2) return true
  return false
}

/** Article qui peut aller sur une carte : en français, lisible sans abonnement, et pas un direct. */
export const isCardWorthy = (h: StoredHeadline) => h.lang === 'fr' && !SUBSCRIBER_ONLY.has(h.source) && !LIVE.test(h.title)

interface Options {
  now: Date
  /** Sujets suivis, dans l'ordre choisi par l'utilisateur. */
  topics: readonly string[]
  /** Cartes déjà dans le paquet du jour : elles ne changent pas, on complète. */
  keep?: readonly StoredHeadline[]
  /** Cartes du paquet précédent : ni les mêmes articles, ni le même sujet du jour. */
  previous?: readonly StoredHeadline[]
}

/**
 * Choisit les cartes de news. La première est le sujet du jour : l'article des dernières 48 h
 * dont les autres titres de la semaine parlent le plus. Les suivantes viennent des 7 derniers
 * jours, une par thème tant que c'est possible. S'il manque des articles, le paquet est plus court.
 */
export function selectNews(headlines: readonly StoredHeadline[], { now, topics, keep = [], previous = [] }: Options): StoredHeadline[] {
  const words = new Map<string, Set<string>>()
  for (const h of headlines) if (!words.has(h.link)) words.set(h.link, titleWords(h.title))
  const wordsOf = (h: StoredHeadline) => words.get(h.link) ?? titleWords(h.title)

  const used = new Set([...keep, ...previous].map((h) => h.link))
  const pool = headlines.filter((h) => topics.includes(h.topic) && isCardWorthy(h) && !used.has(h.link))
  const coverage = new Map<string, number>()
  for (const h of pool) {
    if (coverage.has(h.link)) continue
    let n = 0
    for (const [link, other] of words) if (link !== h.link && sameStory(wordsOf(h), other)) n++
    coverage.set(h.link, n)
  }
  const ranked = [...pool].sort((a, b) => (coverage.get(b.link) ?? 0) - (coverage.get(a.link) ?? 0) || b.publishedAt.localeCompare(a.publishedAt))

  const chosen = [...keep]
  const isNew = (h: StoredHeadline) => !chosen.some((c) => c.link === h.link || sameStory(wordsOf(c), wordsOf(h)))

  if (chosen.length === 0) {
    const since = new Date(now.getTime() - 2 * DAY_MS).toISOString()
    const yesterday = previous[0]
    const lead = ranked.find((h) => h.publishedAt >= since && !(yesterday && sameStory(wordsOf(yesterday), wordsOf(h))))
    if (lead) chosen.push(lead)
    else if (ranked[0]) chosen.push(ranked[0])
  }
  // Un thème par carte d'abord, puis on complète avec les thèmes déjà pris.
  for (const topic of topics) {
    if (chosen.length >= NEWS_CARDS) break
    if (chosen.some((c) => c.topic === topic)) continue
    const best = ranked.find((h) => h.topic === topic && isNew(h))
    if (best) chosen.push(best)
  }
  for (const h of ranked) {
    if (chosen.length >= NEWS_CARDS) break
    if (isNew(h)) chosen.push(h)
  }
  return chosen
}
