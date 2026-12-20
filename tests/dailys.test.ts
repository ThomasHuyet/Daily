import { describe, expect, it } from 'vitest'
import type { Game } from '../src/games/catalog'
import type { Play, StoredHeadline } from '../src/games/db'
import { dailys, dailysTopics } from '../src/home/dailys'

// Jeux et titres fictifs.
const game = (id: string): Game => ({ id, name: `Jeu ${id}`, url: `https://exemple.test/${id}`, kind: '' })
const games = [game('a'), game('b'), game('c')]
const today = '2026-12-20'
const play = (gameId: string, day = today): Play => ({ id: `${day}:${gameId}`, gameId, day, openedAt: `${day}T08:00:00.000Z` })
const headline = (topic: string, n: number, read = false): StoredHeadline => ({
  id: `${topic}:https://exemple.test/article-${n}`,
  topic,
  title: `Titre fictif ${n}`,
  link: `https://exemple.test/article-${n}`,
  summary: '',
  publishedAt: '2026-12-20T08:00:00.000Z',
  source: 'Média fictif',
  lang: 'fr',
  day: today,
  read,
})
const topics = [
  { id: 'france', name: 'France', followed: true, keywords: [] },
  { id: 'monde', name: 'Monde', followed: true, keywords: [] },
  { id: 'sport', name: 'Sport', followed: false, keywords: [] },
]

describe('bloc Daily’s', () => {
  it('Continuer ouvre le prochain jeu pas fait, dans l’ordre de la liste', () => {
    const state = dailys(games, [play('a'), play('b', '2026-12-19')], today, [])
    expect(state.gamesDone).toBe(1)
    expect(state.next).toEqual({ kind: 'game', game: games[1] })
  })

  it('puis le premier onglet de news non lu, quand tous les jeux sont faits', () => {
    const t = dailysTopics(topics, [headline('france', 1, true), headline('monde', 2), headline('sport', 3)])
    const state = dailys(games, games.map((g) => play(g.id)), today, t)
    expect(state.topicsTotal).toBe(2)
    expect(state.topicsRead).toBe(1)
    expect(state.next).toMatchObject({ kind: 'news', topic: { id: 'monde', unread: 1 } })
    expect(state.ratio).toBeCloseTo(4 / 5)
  })

  it('jauge pleine et fin de journée quand tout est fait', () => {
    const t = dailysTopics(topics, [headline('france', 1, true), headline('monde', 2, true)])
    const state = dailys(games, games.map((g) => play(g.id)), today, t)
    expect(state.next).toEqual({ kind: 'done' })
    expect(state.ratio).toBe(1)
  })

  it('un sujet sans titre aujourd’hui ne compte pas', () => {
    const t = dailysTopics(topics, [headline('france', 1)])
    const state = dailys(games, [], today, t)
    expect(state.topicsTotal).toBe(1)
    expect(state.topicsRead).toBe(0)
  })

  it('les mots-clés d’un sujet filtrent ses titres', () => {
    const t = dailysTopics([{ id: 'france', name: 'France', followed: true, keywords: ['budget'] }], [headline('france', 1)])
    expect(t[0]).toMatchObject({ total: 0, unread: 0 })
  })
})
