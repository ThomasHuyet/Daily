import type { Game } from '../games/catalog'
import type { Play, StoredHeadline } from '../games/db'
import type { Day } from '../lib/days'
import { matchesKeywords, type TopicSetting } from '../settings/settings'

export interface DailysTopic {
  id: string
  name: string
  /** Titres des dernières 24 h du sujet (après filtre par mots-clés). */
  total: number
  unread: number
}

export type DailysNext = { kind: 'game'; game: Game } | { kind: 'news'; topic: DailysTopic } | { kind: 'done' }

export interface Dailys {
  gamesDone: number
  gamesTotal: number
  /** Sujets suivis qui ont des titres aujourd'hui, et parmi eux ceux entièrement lus. */
  topicsRead: number
  topicsTotal: number
  /** Ce qu'ouvre le bouton « Continuer » : le prochain jeu, puis le premier onglet non lu. */
  next: DailysNext
  /** Part de la journée faite, de 0 à 1 (un jeu et un sujet comptent pareil). */
  ratio: number
}

/** Sujets suivis, dans l'ordre de l'utilisateur, avec leurs titres du jour lus et non lus. */
export function dailysTopics(
  topics: readonly (TopicSetting & { name: string })[],
  headlines: readonly StoredHeadline[],
): DailysTopic[] {
  return topics
    .filter((t) => t.followed)
    .map((t) => {
      const own = headlines.filter((h) => h.topic === t.id && matchesKeywords(`${h.title} ${h.summary}`, t.keywords))
      return { id: t.id, name: t.name, total: own.length, unread: own.filter((h) => !h.read).length }
    })
}

/** État du bloc « Daily's » de l'Accueil (spec V2, PR 4). */
export function dailys(games: readonly Game[], plays: readonly Play[], today: Day, topics: readonly DailysTopic[]): Dailys {
  const played = new Set(plays.filter((p) => p.day === today).map((p) => p.gameId))
  const nextGame = games.find((g) => !played.has(g.id))
  // Un sujet sans aucun titre aujourd'hui (édition pas encore chargée, flux vide) ne compte pas.
  const counted = topics.filter((t) => t.total > 0)
  const nextTopic = counted.find((t) => t.unread > 0)
  const gamesDone = games.length - games.filter((g) => !played.has(g.id)).length
  const topicsRead = counted.length - counted.filter((t) => t.unread > 0).length
  const total = games.length + counted.length
  return {
    gamesDone,
    gamesTotal: games.length,
    topicsRead,
    topicsTotal: counted.length,
    next: nextGame ? { kind: 'game', game: nextGame } : nextTopic ? { kind: 'news', topic: nextTopic } : { kind: 'done' },
    ratio: total === 0 ? 0 : (gamesDone + topicsRead) / total,
  }
}
