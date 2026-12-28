import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB } from '../src/games/db'
import { markSeen, seenBefore } from '../src/news/seen'

describe('cartes déjà vues', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`vues-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })
  const link = 'https://exemple.test/article'

  it('compte à partir du lendemain, sans tenir compte du suffixe de suivi', async () => {
    await markSeen(db, `${link}#flux`, '2026-12-26')
    expect([...(await seenBefore(db, '2026-12-26'))]).toEqual([])
    expect([...(await seenBefore(db, '2026-12-27'))]).toEqual([link])
  })

  it('garde le premier jour quand la carte est revue', async () => {
    await markSeen(db, link, '2026-12-26')
    await markSeen(db, link, '2026-12-27')
    expect((await seenBefore(db, '2026-12-27')).has(link)).toBe(true)
  })

  it('n’en perd aucune quand plusieurs cartes s’affichent ensemble', async () => {
    await Promise.all(Array.from({ length: 8 }, (_, i) => markSeen(db, `${link}/${i}`, '2026-12-26')))
    expect((await seenBefore(db, '2026-12-27')).size).toBe(8)
  })

  it('oublie les articles trop anciens pour revenir', async () => {
    await markSeen(db, `${link}/ancien`, '2026-11-01')
    await markSeen(db, link, '2026-12-26')
    expect([...(await seenBefore(db, '2026-12-27'))]).toEqual([link])
  })
})
