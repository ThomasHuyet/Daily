import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CATALOG, DEFAULT_GAMES } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { DEFAULT_EXTRAS, EXTRA_CATALOG, EXTRA_CATEGORIES } from '../src/games/extras'
import { markPlayed } from '../src/games/plays'
import { completeDays } from '../src/games/stats'
import { exportBackup, importBackup, readBackup } from '../src/settings/backup'
import { gamesSchema, loadExtraGames, loadGames, saveExtraGames } from '../src/settings/settings'

const DAY = '2026-12-25'
const custom = { id: 'jeu-fictif', name: 'Jeu fictif', kind: '', url: 'https://jeu.example/' }

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

describe('catalogue des jeux non quotidiens', () => {
  it('a des jeux valides, sans identifiant en double, jeux du jour compris', () => {
    for (const category of EXTRA_CATEGORIES) expect(gamesSchema.safeParse([...EXTRA_CATALOG[category]]).success).toBe(true)
    const ids = [...CATALOG, ...EXTRA_CATALOG.free, ...EXTRA_CATALOG.multi].map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('affiche au départ les jeux demandés par Thomas', async () => {
    expect((await loadExtraGames(db, 'free')).map((g) => g.id)).toEqual(['mots-croises', 'sudoku', 'scrabble', 'mahjong'])
    expect((await loadExtraGames(db, 'multi')).map((g) => g.id)).toEqual(['limite-limite', 'gartic-phone', 'geoguessr', 'jklm'])
  })
})

describe('listes « À volonté » et « À plusieurs »', () => {
  it('s’enregistrent séparément, sans toucher aux jeux du jour', async () => {
    await saveExtraGames(db, 'free', [custom])
    expect(await loadExtraGames(db, 'free')).toEqual([custom])
    expect(await loadExtraGames(db, 'multi')).toEqual(DEFAULT_EXTRAS.multi)
    expect(await loadGames(db)).toEqual(DEFAULT_GAMES)
  })

  it('une liste vide reste vide', async () => {
    await saveExtraGames(db, 'multi', [])
    expect(await loadExtraGames(db, 'multi')).toEqual([])
  })

  it('un lien corrigé dans le catalogue remplace celui déjà enregistré', async () => {
    const sudoku = EXTRA_CATALOG.free.find((g) => g.id === 'sudoku')!
    await saveExtraGames(db, 'free', [{ ...sudoku, url: 'https://ancien.example/' }])
    expect(await loadExtraGames(db, 'free')).toEqual([sudoku])
  })

  it('modifier ces listes ne change ni les jours bouclés ni la liste du jour', async () => {
    for (const game of DEFAULT_GAMES) await markPlayed(db, game.id, DAY)
    const before = { plays: await db.plays.toArray(), days: await db.days.toArray() }
    await saveExtraGames(db, 'free', [...EXTRA_CATALOG.free])
    await saveExtraGames(db, 'multi', [])
    expect({ plays: await db.plays.toArray(), days: await db.days.toArray() }).toEqual(before)
    expect(completeDays(before.plays, before.days)).toEqual(new Set([DAY]))
  })
})

describe('sauvegarde', () => {
  it('exporte puis réimporte les deux listes', async () => {
    await saveExtraGames(db, 'free', [custom])
    await saveExtraGames(db, 'multi', [])
    const read = readBackup(JSON.stringify(await exportBackup(db)))
    const other = openDb(`test-${Math.random()}`)
    expect(read.ok).toBe(true)
    if (read.ok) await importBackup(other, read.backup)
    expect(await loadExtraGames(other, 'free')).toEqual([custom])
    expect(await loadExtraGames(other, 'multi')).toEqual([])
    await other.delete()
  })

  it('une ancienne sauvegarde, sans ces listes, redonne les jeux de départ', async () => {
    await saveExtraGames(db, 'free', [custom])
    const read = readBackup(JSON.stringify({ app: 'daily', version: 1, exportedAt: '', plays: [] }))
    expect(read.ok).toBe(true)
    if (read.ok) await importBackup(db, read.backup, DAY)
    expect(await loadExtraGames(db, 'free')).toEqual(DEFAULT_EXTRAS.free)
  })
})
