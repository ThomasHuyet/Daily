import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_GAMES } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { markPlayed, saveResult, sortGames, unmarkPlayed } from '../src/games/plays'
import { parseScore } from '../src/games/result'

// Résultats de partage fictifs, au format des jeux.
const WORDLE_WIN = 'Wordle 1 642 3/6\n\n⬛🟨⬛⬛⬛\n⬛🟩🟩⬛🟨\n🟩🟩🟩🟩🟩'

describe('score lu dans un résultat collé', () => {
  it('lit les essais de Wordle', () => {
    expect(parseScore('wordle', WORDLE_WIN)).toEqual({ attempts: 3, max: 6 })
    expect(parseScore('wordle', 'Wordle 1,642 5/6*')).toEqual({ attempts: 5, max: 6 })
  })

  it('reconnaît une partie perdue', () => {
    expect(parseScore('wordle', 'Wordle 1 642 X/6')).toEqual({ attempts: null, max: 6 })
  })

  it("ne devine rien d'un format inconnu", () => {
    expect(parseScore('wordle', 'pas un résultat')).toBeUndefined()
    expect(parseScore('krillion', 'Krillion #140 : 4 200 m')).toBeUndefined()
  })
})

describe('tri des cartes', () => {
  it('met les jeux déjà ouverts en fin de liste, dans le même ordre', () => {
    const plays = [{ id: 'x', gameId: 'perceptle', day: '2026-12-17', openedAt: '' }]
    expect(sortGames(DEFAULT_GAMES, plays).map((g) => g.id)).toEqual(['wordle', 'dailygeo', 'krillion', 'flagle', 'perceptle'])
  })
})

describe('jeux joués', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('note un jeu ouvert une seule fois par jour', async () => {
    await markPlayed(db, 'wordle', '2026-12-17', new Date('2026-12-17T08:00:00Z'))
    await markPlayed(db, 'wordle', '2026-12-17', new Date('2026-12-17T09:00:00Z'))
    await markPlayed(db, 'wordle', '2026-12-18')
    const plays = await db.plays.where('gameId').equals('wordle').toArray()
    expect(plays.map((p) => p.day)).toEqual(['2026-12-17', '2026-12-18'])
    expect(plays[0]?.openedAt).toBe('2026-12-17T08:00:00.000Z')
  })

  it('annule un clic par erreur', async () => {
    await markPlayed(db, 'flagle', '2026-12-17')
    await unmarkPlayed(db, 'flagle', '2026-12-17')
    expect(await db.plays.count()).toBe(0)
  })

  it('enregistre le résultat collé et son score', async () => {
    await markPlayed(db, 'wordle', '2026-12-17')
    expect(await saveResult(db, 'wordle', '2026-12-17', `  ${WORDLE_WIN}  `)).toEqual({ ok: true })
    const play = await db.plays.get('2026-12-17:wordle')
    expect(play?.result).toBe(WORDLE_WIN)
    expect(play?.score).toEqual({ attempts: 3, max: 6 })
  })

  it('refuse un résultat vide, trop long, ou sur un jeu pas ouvert', async () => {
    await markPlayed(db, 'wordle', '2026-12-17')
    expect(await saveResult(db, 'wordle', '2026-12-17', '   ')).toMatchObject({ ok: false })
    expect(await saveResult(db, 'wordle', '2026-12-17', 'a'.repeat(1001))).toMatchObject({ ok: false })
    expect(await saveResult(db, 'krillion', '2026-12-17', 'texte')).toEqual({ ok: false, error: 'Ouvre d’abord le jeu aujourd’hui.' })
  })
})
