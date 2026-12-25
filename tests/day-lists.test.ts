import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Game } from '../src/games/catalog'
import { openDb, type DailyDB } from '../src/games/db'
import { markPlayed, unmarkPlayed } from '../src/games/plays'
import { completeDays, streaks } from '../src/games/stats'
import { addDays, dayOf } from '../src/lib/days'
import { exportBackup, importBackup, readBackup } from '../src/settings/backup'
import { saveGames } from '../src/settings/settings'

// Jeux fictifs.
const game = (id: string): Game => ({ id, name: `Jeu ${id}`, url: `https://exemple.test/${id}`, kind: '' })
const [a, b, c] = [game('a'), game('b'), game('c')]
const TODAY = '2026-12-25'
const YESTERDAY = '2026-12-24'

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

const complete = async (from = db) => [...completeDays(await from.plays.toArray(), await from.days.toArray())].sort()
const play = async (day: string, ...ids: string[]) => {
  for (const id of ids) await markPlayed(db, id, day)
}

describe('jours bouclés et liste de jeux', () => {
  it('ajouter un jeu ne change ni les jours passés ni la série', async () => {
    await saveGames(db, [a, b], YESTERDAY)
    await play(YESTERDAY, 'a', 'b')
    await play(TODAY, 'a', 'b')
    await saveGames(db, [a, b, c], TODAY)
    expect(await complete()).toEqual([YESTERDAY, TODAY])
    expect(streaks(await complete(), TODAY)).toEqual({ current: 2, best: 2 })
  })

  it('un jeu ajouté après une journée bouclée compte dès le lendemain', async () => {
    await saveGames(db, [a, b], YESTERDAY)
    await play(YESTERDAY, 'a', 'b')
    await saveGames(db, [a, b, c], YESTERDAY)
    await play(TODAY, 'a', 'b')
    expect(await complete()).toEqual([YESTERDAY])
    await play(TODAY, 'c')
    expect(await complete()).toEqual([YESTERDAY, TODAY])
  })

  it('un jour pas encore bouclé suit la liste', async () => {
    await saveGames(db, [a, b], TODAY)
    await play(TODAY, 'a')
    await saveGames(db, [a, b, c], TODAY)
    await play(TODAY, 'b')
    expect(await complete()).toEqual([])
    await saveGames(db, [a, b], TODAY)
    expect(await complete()).toEqual([TODAY])
  })

  it('retirer un jeu ne boucle pas les jours passés', async () => {
    await saveGames(db, [a, b], YESTERDAY)
    await play(YESTERDAY, 'a')
    await saveGames(db, [a], TODAY)
    expect(await complete()).toEqual([])
  })

  it('« Pas joué » rouvre un jour bouclé, qui suit alors la liste actuelle', async () => {
    await saveGames(db, [a, b], TODAY)
    await play(TODAY, 'a', 'b')
    await saveGames(db, [a, b, c], TODAY)
    await unmarkPlayed(db, 'b', TODAY)
    expect(await complete()).toEqual([])
    await play(TODAY, 'b')
    expect(await complete()).toEqual([])
    await play(TODAY, 'c')
    expect(await complete()).toEqual([TODAY])
  })

  it('une liste vide ne boucle aucun jour et garde les jours passés', async () => {
    await saveGames(db, [a, b], YESTERDAY)
    await play(YESTERDAY, 'a', 'b')
    await play(TODAY, 'a')
    await saveGames(db, [], TODAY)
    expect(await complete()).toEqual([YESTERDAY])
  })
})

describe('mise à jour de la base (version 4)', () => {
  it('garde les jeux joués et ne reprend que le jour même', async () => {
    const today = dayOf()
    const before = addDays(today, -1)
    const name = `test-${Math.random()}`
    const old = new Dexie(name)
    old.version(1).stores({ plays: 'id, day, gameId' })
    old.version(2).stores({ headlines: 'id, topic, publishedAt', editions: 'topic' })
    old.version(3).stores({ settings: 'key' })
    await old.table('settings').put({ key: 'games', value: [a, b] })
    for (const day of [before, today]) for (const gameId of ['a', 'b']) await old.table('plays').add({ id: `${day}:${gameId}`, gameId, day, openedAt: `${day}T08:00:00.000Z` })
    old.close()

    const upgraded = openDb(name)
    expect(await upgraded.plays.count()).toBe(4)
    expect(await complete(upgraded)).toEqual([today])
    await upgraded.delete()
  })
})

describe('sauvegarde des jours', () => {
  it('exporte puis réimporte les listes de chaque jour', async () => {
    await saveGames(db, [a, b], YESTERDAY)
    await play(YESTERDAY, 'a', 'b')
    await saveGames(db, [a, b, c], TODAY)
    const read = readBackup(JSON.stringify(await exportBackup(db)))
    const other = openDb(`test-${Math.random()}`)
    if (read.ok) await importBackup(other, read.backup, TODAY)
    expect(await complete(other)).toEqual([YESTERDAY])
    await other.delete()
  })

  it('accepte une ancienne sauvegarde, sans jour passé bouclé', async () => {
    await saveGames(db, [a], YESTERDAY)
    await play(YESTERDAY, 'a')
    await play(TODAY, 'a')
    const old = { ...(await exportBackup(db)), days: undefined }
    const read = readBackup(JSON.stringify(old))
    expect(read.ok).toBe(true)
    if (read.ok) await importBackup(db, read.backup, TODAY)
    expect(await db.plays.count()).toBe(2)
    expect(await complete()).toEqual([TODAY])
  })
})
