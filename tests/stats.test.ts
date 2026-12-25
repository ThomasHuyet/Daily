import { describe, expect, it } from 'vitest'
import type { Play } from '../src/games/db'
import { completeDays, gameStats, monthDays, streaks } from '../src/games/stats'

const play = (gameId: string, day: string, attempts?: number | null): Play => ({
  id: `${day}:${gameId}`,
  gameId,
  day,
  openedAt: `${day}T08:00:00.000Z`,
  ...(attempts !== undefined && { result: 'fictif', score: { attempts, max: 6 } }),
})

describe('séries', () => {
  it('compte les jours consécutifs, même en passant un mois', () => {
    expect(streaks(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-02')).toEqual({ current: 4, best: 4 })
  })

  it("garde la série d'hier tant qu'on n'a pas encore joué aujourd'hui", () => {
    expect(streaks(['2026-12-15', '2026-12-16'], '2026-12-17')).toEqual({ current: 2, best: 2 })
  })

  it('remet la série à zéro après un jour manqué, mais garde la meilleure', () => {
    expect(streaks(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10'], '2026-12-17')).toEqual({ current: 0, best: 3 })
  })

  it('ignore les doublons et une liste vide', () => {
    expect(streaks(['2026-12-17', '2026-12-17'], '2026-12-17')).toEqual({ current: 1, best: 1 })
    expect(streaks([], '2026-12-17')).toEqual({ current: 0, best: 0 })
  })
})

describe('statistiques par jeu', () => {
  it('calcule moyenne et répartition des scores lus', () => {
    const plays = [play('wordle', '2026-12-15', 3), play('wordle', '2026-12-16', 4), play('wordle', '2026-12-17', null), play('flagle', '2026-12-17')]
    const stats = gameStats(plays, 'wordle', '2026-12-17')
    expect(stats.daysPlayed).toBe(3)
    expect(stats.streaks).toEqual({ current: 3, best: 3 })
    expect(stats.scores).toEqual({ count: 3, average: 3.5, distribution: [0, 0, 1, 1, 0, 0], lost: 1, max: 6 })
  })

  it('donne la moyenne des coups, sans répartition, pour un jeu sans limite', () => {
    const counted = (day: string, attempts: number): Play => ({ ...play('cemantix', day), score: { attempts, max: null } })
    const stats = gameStats([counted('2026-12-16', 40), counted('2026-12-17', 60)], 'cemantix', '2026-12-17')
    expect(stats.scores).toEqual({ count: 2, average: 50, distribution: [], lost: 0, max: null })
  })

  it("n'affiche pas de scores pour un jeu sans score lu", () => {
    expect(gameStats([play('flagle', '2026-12-17')], 'flagle', '2026-12-17').scores).toBeUndefined()
  })
})

describe('jours complets et calendrier', () => {
  it('garde les jours où tous les jeux de la liste du jour ont été ouverts', () => {
    const plays = [play('a', '2026-12-16'), play('b', '2026-12-16'), play('a', '2026-12-17')]
    expect([...completeDays(plays, [{ day: '2026-12-16', gameIds: ['a', 'b'] }, { day: '2026-12-17', gameIds: ['a', 'b'] }])]).toEqual(['2026-12-16'])
  })

  it('liste les jours du mois', () => {
    expect(monthDays('2026-12-17')).toHaveLength(31)
    expect(monthDays('2027-02-10').at(-1)).toBe('2027-02-28')
  })
})
