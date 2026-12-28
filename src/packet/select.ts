import type { StoredHeadline } from '../games/db'
import { articleOf, LIVE, sameStory, POLITICAL, sharedWords, titleWords, type Title } from '../news/subjects'

/** Un sujet du jour, trois cartes des thèmes du profil et une carte « Pour changer ». */
export const NEWS_CARDS = 5
/** Cartes des thèmes du profil, sujet du jour compris. */
const THEME_CARDS = 4

const DAY_MS = 86_400_000

/** Article qui peut aller sur une carte : en français, et pas un direct. */
export const isCardWorthy = (h: StoredHeadline) => h.lang === 'fr' && !LIVE.test(h.title)

interface Options {
  now: Date
  /** Sujets suivis, dans l'ordre choisi par l'utilisateur. */
  topics: readonly string[]
  /** Thèmes du profil, parmi `topics`. Par défaut, tous. */
  themes?: readonly string[]
  /** Médias préférés à égalité, sauf en politique. */
  favored?: readonly string[]
  /** Cartes déjà dans le paquet du jour : elles ne changent pas, on complète. */
  keep?: readonly StoredHeadline[]
  /** Cartes du paquet précédent : ni les mêmes articles, ni le même sujet du jour. */
  previous?: readonly StoredHeadline[]
  /** Articles déjà servis dans les paquets d'avant : ils ne reviennent pas. */
  served?: readonly string[]
}

/**
 * Choisit les cartes de news. La première est le sujet du jour : l'article des dernières 48 h, dans les
 * thèmes du profil, dont les autres titres de la semaine parlent le plus. Trois autres cartes viennent
 * de ces thèmes, un par carte tant que c'est possible, puis une d'un autre thème suivi. S'il manque des
 * articles, le paquet est plus court.
 */
export function selectNews(headlines: readonly StoredHeadline[], { now, topics, themes = topics, favored = [], keep = [], previous = [], served = [] }: Options): StoredHeadline[] {
  const words = new Map<string, Title>()
  for (const h of headlines) if (!words.has(articleOf(h))) words.set(articleOf(h), titleWords(h.title))
  const wordsOf = (h: StoredHeadline) => words.get(articleOf(h)) ?? titleWords(h.title)

  const used = new Set([...[...keep, ...previous].map(articleOf), ...served])
  const pool = headlines.filter((h) => topics.includes(h.topic) && isCardWorthy(h) && !used.has(articleOf(h)))
  const coverage = new Map<string, number>()
  for (const h of pool) {
    if (coverage.has(articleOf(h))) continue
    let n = 0
    for (const [link, other] of words) if (link !== articleOf(h) && sameStory(wordsOf(h), other)) n++
    coverage.set(articleOf(h), n)
  }
  const isFavored = (h: StoredHeadline) => Number(favored.includes(h.source) && !POLITICAL.has(h.topic))
  const ranked = [...pool].sort(
    (a, b) => (coverage.get(articleOf(b)) ?? 0) - (coverage.get(articleOf(a)) ?? 0) || isFavored(b) - isFavored(a) || b.publishedAt.localeCompare(a.publishedAt),
  )
  // Les thèmes absents du paquet précédent d'abord : avec plus de thèmes que de cartes, chacun a son tour.
  const isStale = (topic: string) => Number(previous.some((h) => h.topic === topic))
  const byTurn = (list: readonly string[]) => [...list].sort((a, b) => isStale(a) - isStale(b))
  const mine = byTurn(themes)
  const others = byTurn(topics.filter((t) => !themes.includes(t)))

  const chosen = [...keep]
  const isNew = (h: StoredHeadline, min: number) => !chosen.some((c) => articleOf(c) === articleOf(h) || sameStory(wordsOf(c), wordsOf(h)) || sharedWords(wordsOf(c), wordsOf(h)) >= min)

  if (chosen.length === 0) {
    const since = new Date(now.getTime() - 2 * DAY_MS).toISOString()
    const yesterday = previous[0]
    const own = ranked.filter((h) => mine.includes(h.topic))
    const lead = own.find((h) => h.publishedAt >= since && !(yesterday && sameStory(wordsOf(yesterday), wordsOf(h))))
    if (lead) chosen.push(lead)
    else if (own[0]) chosen.push(own[0])
  }
  // Un thème par carte d'abord, puis on complète avec les thèmes déjà pris. Un seul mot en commun
  // suffit à écarter un article (autant varier) ; s'il manque des cartes, on en accepte un.
  const add = (from: readonly string[], limit: number) => {
    const full = () => chosen.length >= NEWS_CARDS || chosen.filter((c) => from.includes(c.topic)).length >= limit
    for (const min of [1, 2]) {
      for (const topic of from) {
        if (full()) return
        if (chosen.some((c) => c.topic === topic)) continue
        const best = ranked.find((h) => h.topic === topic && isNew(h, min))
        if (best) chosen.push(best)
      }
    }
    for (const min of [1, 2]) {
      for (const h of ranked) {
        if (full()) return
        if (from.includes(h.topic) && isNew(h, min)) chosen.push(h)
      }
    }
  }
  if (others.length > 0) {
    add(mine, THEME_CARDS)
    add(others, NEWS_CARDS - THEME_CARDS)
  }
  // Ce qui manque encore : ses thèmes, puis n'importe lequel.
  add(mine, NEWS_CARDS)
  add(others, NEWS_CARDS)
  return chosen
}
