import { describe, expect, it, vi } from 'vitest'
import type { Game } from '../src/games/catalog'
import type { Play } from '../src/games/db'
import { dailys, openGames, openLabel } from '../src/home/dailys'

// Jeux fictifs.
const game = (id: string): Game => ({ id, name: `Jeu ${id}`, url: `https://exemple.test/${id}`, kind: '' })
const games = [game('a'), game('b'), game('c')]
const today = '2026-12-20'
const play = (gameId: string, day = today): Play => ({ id: `${day}:${gameId}`, gameId, day, openedAt: `${day}T08:00:00.000Z` })
describe('bloc Daily’s', () => {
  it('liste les jeux pas encore faits aujourd’hui, dans l’ordre de la liste', () => {
    const state = dailys(games, [play('b'), play('a', '2026-12-19')], today)
    expect(state.gamesDone).toBe(1)
    expect(state.remaining.map((g) => g.id)).toEqual(['a', 'c'])
    expect(state.ratio).toBeCloseTo(1 / 3)
  })

  it('jauge pleine quand tous les jeux sont faits', () => {
    const state = dailys(games, games.map((g) => play(g.id)), today)
    expect(state.remaining).toEqual([])
    expect(state.ratio).toBe(1)
  })

  it('jauge vide sans aucun jeu dans la liste', () => {
    expect(dailys([], [], today).ratio).toBe(0)
  })

  it('le bouton annonce le nombre de jeux à ouvrir', () => {
    expect(openLabel(5, 5)).toBe('Ouvrir les 5 jeux')
    expect(openLabel(3, 5)).toBe('Ouvrir les 3 jeux restants')
    expect(openLabel(1, 5)).toBe('Ouvrir le dernier jeu')
    expect(openLabel(1, 1)).toBe('Ouvrir le jeu')
  })
})

describe('ouverture de tous les jeux', () => {
  it('ouvre chaque jeu dans son onglet, sans lien de retour vers Daily', () => {
    const tabs: { opener: unknown }[] = []
    const open = vi.fn(() => {
      const tab = { opener: 'Daily' }
      tabs.push(tab)
      return tab
    })
    expect(openGames(games, open)).toEqual(games)
    expect(open.mock.calls).toEqual(games.map((g) => [g.url, '_blank']))
    expect(tabs.map((t) => t.opener)).toEqual([null, null, null])
  })

  it('ne renvoie que les jeux que le navigateur a laissé ouvrir', () => {
    const open = vi.fn().mockReturnValueOnce({ opener: null }).mockReturnValue(null)
    expect(openGames(games, open).map((g) => g.id)).toEqual(['a'])
  })
})
