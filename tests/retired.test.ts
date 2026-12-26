import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CATALOG, DEFAULT_GAMES, type Game } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { EXTRA_CATALOG } from '../src/games/extras'
import { RESERVED_IDS, RETIRED } from '../src/games/retired'
import { loadExtraGames, loadGames, newGameId, saveExtraGames, saveGames } from '../src/settings/settings'

const old = (id: string): Game => ({ id, name: id, kind: '', url: `https://${id}.example/` })
const ids = (games: Game[]) => games.map((g) => g.id)
const [wordle, perceptle] = DEFAULT_GAMES as [Game, Game]

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('jeux retirés du catalogue', () => {
  it('ne sont plus proposés, et leur remplaçant existe', () => {
    const known = [...CATALOG, ...EXTRA_CATALOG.free, ...EXTRA_CATALOG.multi].map((g) => g.id)
    for (const [id, next] of Object.entries(RETIRED)) {
      expect(known).not.toContain(id)
      if (next !== null) expect(known).toContain(next)
    }
  })

  it('sont remplacés à la même place dans une liste du jour déjà enregistrée', async () => {
    await saveGames(db, [wordle, old('mini'), perceptle])
    expect(ids(await loadGames(db))).toEqual(['wordle', 'mots-croises-du-jour', 'perceptle'])
  })

  it('sont remplacés ou retirés dans « À plusieurs »', async () => {
    await saveExtraGames(db, 'multi', [old('geoguessr'), old('board-game-arena'), old('jeu-fictif')])
    expect(ids(await loadExtraGames(db, 'multi'))).toEqual(['worldguessr', 'jeu-fictif'])
  })

  it('ne créent pas de doublon si le remplaçant est déjà dans la liste', async () => {
    const world = EXTRA_CATALOG.multi.find((g) => g.id === 'worldguessr')!
    await saveExtraGames(db, 'multi', [old('geoguessr'), old('jeu-fictif'), world])
    expect(ids(await loadExtraGames(db, 'multi'))).toEqual(['jeu-fictif', 'worldguessr'])
  })

  it('un abonné peut rajouter GeoGuessr en jeu perso sans qu’il soit remplacé', async () => {
    const id = newGameId('GeoGuessr', RESERVED_IDS)
    expect(id).toBe('geoguessr-2')
    await saveExtraGames(db, 'multi', [old(id)])
    expect(ids(await loadExtraGames(db, 'multi'))).toEqual([id])
  })
})
