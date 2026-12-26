import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoricEvent } from '../src/events/event'
import { openDb, type DailyDB } from '../src/games/db'
import { completeDays } from '../src/games/stats'
import { addDays } from '../src/lib/days'
import { checkOrder, hideYears, mixEvents, moveItem, scoreOf, shareText, solution, yearLabel } from '../src/order/puzzle'
import { loadPuzzle, perfectGames, preparePuzzle, submitOrder } from '../src/order/store'
import { exportBackup, importBackup } from '../src/settings/backup'

const today = '2026-12-26'
// Événements fictifs.
const event = (year: number, text = `Événement ${year}`): HistoricEvent => ({ year, text, url: `https://fr.wikipedia.org/wiki/Fictif_${Math.abs(year)}` })
const events = [event(1200), event(1800), event(1950)]
/** Ordre gagnant pour des événements mélangés. */
const winning = (list: readonly HistoricEvent[]) => list.map((_, i) => i).sort((a, b) => (list[a]?.year ?? 0) - (list[b]?.year ?? 0))

describe('règles de « Remets dans l’ordre »', () => {
  it('ne propose jamais un ordre déjà bon, sur un an, et varie', () => {
    const starts = new Set<string>()
    for (let i = 0; i < 366; i++) {
      const mixed = mixEvents(events, addDays('2026-12-01', i))
      expect(mixed).toHaveLength(3)
      expect(checkOrder(mixed ?? [], [0, 1, 2])).toContain(false)
      starts.add(JSON.stringify(mixed?.map((e) => e.year)))
    }
    expect(starts.size).toBe(5)
  })

  it('donne le même mélange quel que soit l’ordre reçu', () => {
    expect(mixEvents([...events].reverse(), today)).toEqual(mixEvents(events, today))
  })

  it('refuse un jour sans trois événements ou sans ordre possible', () => {
    expect(mixEvents(events.slice(0, 2), today)).toBeNull()
    expect(mixEvents([event(1900, 'a'), event(1900, 'b'), event(1900, 'c')], today)).toBeNull()
  })

  it('compte les places justes, années avant notre ère comprises', () => {
    expect(checkOrder([event(-44), event(476), event(-500)], [2, 0, 1])).toEqual([true, true, true])
    expect(checkOrder(events, [1, 0, 2])).toEqual([false, false, true])
    expect(scoreOf(checkOrder(events, [1, 2, 0]))).toBe(0)
  })

  it('accepte les deux ordres pour une même année', () => {
    const twins = [event(1900, 'a'), event(1900, 'b'), event(2000, 'c')]
    expect(checkOrder(twins, [1, 0, 2])).toEqual([true, true, true])
    expect(solution(twins, [1, 0, 2]).map((e) => e.text)).toEqual(['b', 'a', 'c'])
    expect(solution(twins, [1, 2, 0]).map((e) => e.text)).toEqual(['b', 'a', 'c'])
  })

  it('déplace une ligne', () => {
    expect(moveItem([0, 1, 2], 0, 2)).toEqual([1, 2, 0])
    expect(moveItem([0, 1, 2], 2, 0)).toEqual([2, 0, 1])
  })

  it('cache les années du texte, pas les quantités', () => {
    expect(hideYears(event(2003, 'Le séisme de 2003 à Bam fait 40 000 morts.'))).toBe('Le séisme de •••• à Bam fait 40 000 morts.')
    expect(hideYears(event(2025, 'Le pays, autoproclamé en 1991, est reconnu.'))).toBe('Le pays, autoproclamé en ••••, est reconnu.')
    expect(hideYears(event(887, 'Sacre de l’an 887 devant 170 témoins.'))).toBe('Sacre de l’an •••• devant 170 témoins.')
    expect(hideYears(event(1912, 'Naufrage : 1500 morts, 2 224 passagers, 1 200,5 t.'))).toBe('Naufrage : 1500 morts, 2 224 passagers, 1 200,5 t.')
  })

  it('cache les années dans de vraies tournures de Wikipédia', () => {
    expect(hideYears(event(1893, 'La convention signée en août 1892 est ratifiée.'))).toBe('La convention signée en août •••• est ratifiée.')
    expect(hideYears(event(1984, 'Découverte de la météorite ALH 84001.'))).toBe('Découverte de la météorite ALH 84001.')
    expect(hideYears(event(1969, 'Il tombe 37,8 centimètres de neige, record battu le 16 décembre 2005.'))).toBe('Il tombe 37,8 centimètres de neige, record battu le 16 décembre ••••.')
    expect(hideYears(event(2016, 'La métropole compte plus de 5 000 km2.'))).toBe('La métropole compte plus de 5 000 km2.')
  })

  it('écrit les années avant notre ère', () => {
    expect(yearLabel(-44)).toBe('44 av. J.-C.')
  })

  it('partage le score sans les événements ni les dates', () => {
    expect(shareText(today, [true, false, false])).toBe('Daily, « Remets dans l’ordre » du 26 décembre : 1 sur 3\n✓ ✗ ✗')
  })
})

describe('partie du jour', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('reprend les événements de la carte « Ce jour-là » sans rappeler Wikipédia', async () => {
    await db.settings.put({ key: 'packet', value: { day: today, news: [], events, previous: [] } })
    const fetcher = vi.fn()
    expect(await preparePuzzle(db, today, fetcher)).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
    expect(new Set((await loadPuzzle(db, today))?.events.map((e) => e.year))).toEqual(new Set([1200, 1800, 1950]))
  })

  it('sans paquet du jour, demande les événements une fois puis garde la partie', async () => {
    await db.settings.put({ key: 'packet', value: { day: addDays(today, -1), news: [], events: [event(1), event(2), event(3)], previous: [] } })
    const fetcher = vi.fn().mockResolvedValue(events)
    await preparePuzzle(db, today, fetcher)
    const first = await loadPuzzle(db, today)
    await preparePuzzle(db, today, fetcher)
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('12-26')
    expect(await loadPuzzle(db, today)).toEqual(first)
    expect(await loadPuzzle(db, addDays(today, 1))).toBeNull()
  })

  it('signale un jour injouable et laisse passer l’erreur de réseau', async () => {
    expect(await preparePuzzle(db, today, () => Promise.resolve(events.slice(0, 1)))).toBe(false)
    await expect(preparePuzzle(db, today, () => Promise.reject(new Error('hors ligne')))).rejects.toThrow('hors ligne')
  })

  it('n’accepte qu’un essai par jour', async () => {
    await preparePuzzle(db, today, () => Promise.resolve(events))
    const order = winning((await loadPuzzle(db, today))?.events ?? [])
    const lost = [...order].reverse()
    await submitOrder(db, today, lost)
    await submitOrder(db, today, order)
    const plays = await db.plays.toArray()
    expect(plays.map((p) => p.result)).toEqual(['1 sur 3'])
    expect((await loadPuzzle(db, today))?.answer).toEqual(lost)
    expect(perfectGames(plays)).toBe(0)
  })

  it('compte les sans-faute, sans toucher à la journée des autres jeux', async () => {
    await preparePuzzle(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, winning((await loadPuzzle(db, today))?.events ?? []))
    const plays = await db.plays.toArray()
    expect(perfectGames(plays)).toBe(1)
    expect(await db.days.count()).toBe(0)
    expect(completeDays(plays, await db.days.toArray()).size).toBe(0)
  })

  it('reste « déjà joué » après l’import d’une sauvegarde', async () => {
    await preparePuzzle(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, [0, 1, 2])
    const before = await db.plays.toArray()
    await importBackup(db, await exportBackup(db), today)
    expect(await db.plays.toArray()).toEqual(before)
    await preparePuzzle(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, winning((await loadPuzzle(db, today))?.events ?? []))
    expect(await db.plays.toArray()).toEqual(before)
  })
})
