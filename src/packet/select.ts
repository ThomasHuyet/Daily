import type { StoredHeadline } from '../games/db'
import { SUBSCRIBER_ONLY } from '../news/sources'
import { articleOf, LIVE, sameStory, sharedWords, titleWords, type Title } from '../news/subjects'

/** Un sujet du jour et quatre cartes « La semaine ». */
export const NEWS_CARDS = 5

const DAY_MS = 86_400_000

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
  const words = new Map<string, Title>()
  for (const h of headlines) if (!words.has(articleOf(h))) words.set(articleOf(h), titleWords(h.title))
  const wordsOf = (h: StoredHeadline) => words.get(articleOf(h)) ?? titleWords(h.title)

  const used = new Set([...keep, ...previous].map(articleOf))
  const pool = headlines.filter((h) => topics.includes(h.topic) && isCardWorthy(h) && !used.has(articleOf(h)))
  const coverage = new Map<string, number>()
  for (const h of pool) {
    if (coverage.has(articleOf(h))) continue
    let n = 0
    for (const [link, other] of words) if (link !== articleOf(h) && sameStory(wordsOf(h), other)) n++
    coverage.set(articleOf(h), n)
  }
  const ranked = [...pool].sort((a, b) => (coverage.get(articleOf(b)) ?? 0) - (coverage.get(articleOf(a)) ?? 0) || b.publishedAt.localeCompare(a.publishedAt))

  const chosen = [...keep]
  const isNew = (h: StoredHeadline, min: number) => !chosen.some((c) => articleOf(c) === articleOf(h) || sameStory(wordsOf(c), wordsOf(h)) || sharedWords(wordsOf(c), wordsOf(h)) >= min)

  if (chosen.length === 0) {
    const since = new Date(now.getTime() - 2 * DAY_MS).toISOString()
    const yesterday = previous[0]
    const lead = ranked.find((h) => h.publishedAt >= since && !(yesterday && sameStory(wordsOf(yesterday), wordsOf(h))))
    if (lead) chosen.push(lead)
    else if (ranked[0]) chosen.push(ranked[0])
  }
  // Un thème par carte d'abord, puis on complète avec les thèmes déjà pris. Un seul mot en commun
  // suffit à écarter un article (autant varier) ; s'il manque des cartes, on en accepte un.
  for (const min of [1, 2]) {
    for (const topic of topics) {
      if (chosen.length >= NEWS_CARDS) break
      if (chosen.some((c) => c.topic === topic)) continue
      const best = ranked.find((h) => h.topic === topic && isNew(h, min))
      if (best) chosen.push(best)
    }
  }
  for (const min of [1, 2]) {
    for (const h of ranked) {
      if (chosen.length >= NEWS_CARDS) break
      if (isNew(h, min)) chosen.push(h)
    }
  }
  return chosen
}
