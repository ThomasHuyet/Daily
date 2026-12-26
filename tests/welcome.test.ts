import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_GAMES } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { DEFAULT_SOURCES } from '../src/news/sources'
import { loadGames, loadProfile, loadSources, saveGames } from '../src/settings/settings'
import { finishWelcome, isFirstVisit, loadAnswers, missingTopics } from '../src/welcome/store'

describe('première visite', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(() => db.delete())

  it('ne pose les questions que sur un appareil neuf', async () => {
    expect(await isFirstVisit(db)).toBe(true)
    await db.plays.add({ id: 'wordle:2026-12-26', gameId: 'wordle', day: '2026-12-26', openedAt: '2026-12-26T10:00:00Z' })
    expect(await isFirstVisit(db)).toBe(false)
  })

  it('« Tout passer » garde les choix par défaut et ne revient plus', async () => {
    await finishWelcome(db)
    expect(await isFirstVisit(db)).toBe(false)
    expect((await db.settings.toArray()).map((s) => s.key)).toEqual(['welcome'])
    expect(await loadSources(db)).toEqual([...DEFAULT_SOURCES])
  })

  it('n’enregistre que ce qui a changé', async () => {
    const answers = await loadAnswers(db)
    await finishWelcome(db, { ...answers, topics: ['ecologie', 'tech', 'culture'] })
    expect(await loadProfile(db)).toEqual({ profiles: [], topics: ['ecologie', 'tech', 'culture'] })
    expect(await db.settings.get('games')).toBeUndefined()
    expect(await db.settings.get('sources')).toBeUndefined()
  })

  it('enregistre les médias et les jeux, sans perdre un jeu perso', async () => {
    const custom = { id: 'jeu-fictif', name: 'Jeu fictif', kind: '', url: 'https://jeu.example/' }
    await saveGames(db, [custom, ...DEFAULT_GAMES])
    const answers = await loadAnswers(db)
    await finishWelcome(db, { ...answers, sources: ['Basta!'], gameIds: ['jeu-fictif', 'wordle', 'sutom'] })
    expect((await loadGames(db)).map((g) => g.id)).toEqual(['jeu-fictif', 'wordle', 'sutom'])
    expect(await loadSources(db)).toEqual(['Basta!'])
  })

  it('demande au moins trois thèmes, ou aucun', () => {
    expect([[], ['a'], ['a', 'b', 'c']].map(missingTopics)).toEqual([0, 2, 0])
  })
})
