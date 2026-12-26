import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_GAMES } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { exportBackup, importBackup, readBackup } from '../src/settings/backup'
import { gameSchema, loadGames, loadTopicSettings, matchesKeywords, newGameId, saveGames, saveTopicSettings } from '../src/settings/settings'

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('liste des jeux', () => {
  it('garde la liste par défaut tant que rien n’est enregistré', async () => {
    expect(await loadGames(db)).toEqual(DEFAULT_GAMES)
  })

  it('enregistre une liste modifiée', async () => {
    const games = [DEFAULT_GAMES[1]!, { id: 'jeu-fictif', name: 'Jeu fictif', kind: '', url: 'https://jeu.example/' }]
    await saveGames(db, games)
    expect(await loadGames(db)).toEqual(games)
  })

  it('refuse un lien qui n’est pas en https', () => {
    expect(gameSchema.safeParse({ id: 'x', name: 'X', kind: '', url: 'javascript:alert(1)' }).success).toBe(false)
    expect(gameSchema.safeParse({ id: 'x', name: 'X', kind: '', url: 'http://jeu.example' }).success).toBe(false)
  })

  it('donne un identifiant unique, retrouvé si on rajoute un jeu du même nom', () => {
    expect(newGameId('DailyGeo', [])).toBe('dailygeo')
    expect(newGameId('Wordle', DEFAULT_GAMES.map((g) => g.id))).toBe('wordle-2')
    expect(newGameId('Énigme du jour !', [])).toBe('enigme-du-jour')
  })
})

describe('sujets', () => {
  it('suit tous les sujets par défaut et garde les réglages enregistrés', async () => {
    expect((await loadTopicSettings(db)).every((t) => t.followed && t.keywords.length === 0)).toBe(true)
    await saveTopicSettings(db, [{ id: 'sport', followed: false, keywords: [] }, { id: 'tech', followed: true, keywords: ['IA'] }])
    const topics = await loadTopicSettings(db)
    expect(topics.find((t) => t.id === 'sport')?.followed).toBe(false)
    expect(topics.find((t) => t.id === 'tech')?.keywords).toEqual(['IA'])
    expect(topics.find((t) => t.id === 'tech')?.name).toBe('Tech et IA')
  })

  it('filtre par mot-clé sans tenir compte des accents ni de la casse', () => {
    expect(matchesKeywords('Une fusée décolle', ['FUSEE'])).toBe(true)
    expect(matchesKeywords('Match nul', ['fusée', 'espace'])).toBe(false)
    expect(matchesKeywords('Tout passe', [])).toBe(true)
  })
})

describe('sauvegarde', () => {
  it('exporte puis réimporte jeux joués et réglages', async () => {
    await db.plays.add({ id: '2026-12-17:wordle', gameId: 'wordle', day: '2026-12-17', openedAt: '2026-12-17T08:00:00.000Z', result: 'fictif', score: { attempts: 3, max: 6 } })
    await saveGames(db, [DEFAULT_GAMES[0]!])
    const backup = await exportBackup(db, new Date('2026-12-17T12:00:00Z'))

    const other = openDb(`test-${Math.random()}`)
    await other.plays.add({ id: '2026-12-01:flagle', gameId: 'flagle', day: '2026-12-01', openedAt: '2026-12-01T08:00:00.000Z' })
    const read = readBackup(JSON.stringify(backup))
    expect(read.ok).toBe(true)
    if (read.ok) await importBackup(other, read.backup)
    expect((await other.plays.toArray()).map((p) => p.id)).toEqual(['2026-12-17:wordle'])
    expect(await loadGames(other)).toEqual([DEFAULT_GAMES[0]])
    await other.delete()
  })

  it('refuse un fichier qui n’est pas une sauvegarde Daily, sans rien écrire', async () => {
    expect(readBackup('pas du json')).toEqual({ ok: false, error: 'Ce fichier n’est pas un fichier JSON.' })
    expect(readBackup(JSON.stringify({ app: 'autre', version: 1, exportedAt: '', plays: [] })).ok).toBe(false)
  })
})
