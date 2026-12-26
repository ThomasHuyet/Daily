import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pickEvents, type HistoricEvent } from '../src/events/event'
import { openDb, type DailyDB } from '../src/games/db'
import { completeDays, gameStats } from '../src/games/stats'
import { addDays } from '../src/lib/days'
import { LEVELS, levelEvents, orderPlays, spaced, type LevelId } from '../src/order/levels'
import { checkOrder, hideYears, mixEvents, moveItem, scoreOf, shareText, solution, verdict, yearLabel } from '../src/order/puzzle'
import { loadPuzzle, perfectGames, preparePuzzles, submitOrder } from '../src/order/store'
import { exportBackup, importBackup } from '../src/settings/backup'

const today = '2026-12-26'
// Événements fictifs.
const event = (year: number, text = `Événement ${year}`): HistoricEvent => ({ year, text, url: `https://fr.wikipedia.org/wiki/Fictif_${Math.abs(year)}` })
const events = [event(1200), event(1800), event(1950)]
const level = (id: LevelId) => LEVELS.find((l) => l.id === id) ?? LEVELS[0]
const easy = level('facile')
/** Ordre gagnant pour des événements mélangés. */
const winning = (list: readonly HistoricEvent[]) => list.map((_, i) => i).sort((a, b) => (list[a]?.year ?? 0) - (list[b]?.year ?? 0))

describe('règles de « Remets dans l’ordre »', () => {
  it('ne propose jamais un ordre déjà bon, sur un an, et varie', () => {
    const starts = new Set<string>()
    for (let i = 0; i < 366; i++) {
      const mixed = mixEvents(events, addDays('2026-12-01', i), 3)
      expect(mixed).toHaveLength(3)
      expect(checkOrder(mixed ?? [], [0, 1, 2])).toContain(false)
      starts.add(JSON.stringify(mixed?.map((e) => e.year)))
    }
    expect(starts.size).toBe(5)
  })

  it('donne le même mélange quel que soit l’ordre reçu', () => {
    expect(mixEvents([...events].reverse(), today, 3)).toEqual(mixEvents(events, today, 3))
  })

  it('refuse un jour sans trois événements ou sans ordre possible', () => {
    expect(mixEvents(events.slice(0, 2), today, 3)).toBeNull()
    expect(mixEvents([event(1900, 'a'), event(1900, 'b'), event(1900, 'c')], today, 3)).toBeNull()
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

  it('signale un ordre entièrement à l’envers, à chaque niveau', () => {
    for (const count of [3, 4, 5]) {
      const list = [1000, 1200, 1500, 1800, 2000].slice(0, count).map((y) => event(y))
      const right = list.map((_, i) => i)
      expect(verdict(list, right)).toBe('Tout est dans l’ordre !')
      expect(verdict(list, [...right].reverse())).toContain('à l’envers')
    }
    expect(verdict(events, [1, 2, 0])).toBe('Raté pour cette fois.')
    expect(verdict(events, [1, 0, 2])).toBe('Un seul est à sa place.')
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
    expect(shareText(today, easy, [true, false, false])).toBe('Picore, « Remets dans l’ordre » du 26 décembre\nFacile : 1 sur 3\n✓ ✗ ✗')
  })
})

describe('niveaux', () => {
  const many = [1200, 1500, 1700, 1800, 1850, 1900, 1950, 1955, 1960, 1965, 1970, 1975, 1980, 1985, 1990].map((y) => event(y))
  const years = (list: readonly HistoricEvent[] | null) => list?.map((e) => e.year) ?? []

  it('choisit des époques éloignées puis proches, sans répéter un événement', () => {
    const { moyen, difficile } = levelEvents(many, today)
    expect(moyen).toHaveLength(4)
    expect(difficile).toHaveLength(5)
    const far = years(moyen)
    far.slice(1).forEach((y, i) => expect(y - (far[i] ?? 0)).toBeGreaterThanOrEqual(60))
    const close = years(difficile)
    close.slice(1).forEach((y, i) => expect(y - (close[i] ?? 0)).toBeGreaterThanOrEqual(2))
    expect((close.at(-1) ?? 0) - (close[0] ?? 0)).toBeLessThanOrEqual(50)
    const card = years(pickEvents(many))
    expect(new Set([...card, ...far, ...close]).size).toBe(12)
  })

  it('retire un niveau quand il manque des événements', () => {
    expect(levelEvents(events, today)).toEqual({ moyen: null, difficile: null })
    expect(levelEvents([...events, event(1300), event(1400), event(1500), event(1600)], today).difficile).toBeNull()
  })

  it('écarte les textes trop longs et préfère les courts', () => {
    expect(levelEvents(many.map((e) => ({ ...e, text: 'a'.repeat(201) })), today).moyen).toBeNull()
    expect(spaced([event(1900, 'texte long'), event(1901, 'court'), event(1950)], 2, 10)?.[0]?.text).toBe('court')
  })

  it('mélange quatre et cinq événements avec au plus un déjà à sa place', () => {
    for (const count of [4, 5]) {
      const list = many.slice(0, count)
      const starts = new Set<string>()
      for (let i = 0; i < 366; i++) {
        const mixed = mixEvents(list, addDays('2026-12-01', i), count) ?? []
        expect(mixed).toHaveLength(count)
        expect(scoreOf(checkOrder(mixed, mixed.map((_, k) => k)))).toBeLessThanOrEqual(1)
        starts.add(JSON.stringify(years(mixed)))
      }
      expect(starts.size).toBeGreaterThan(10)
    }
  })

  it('un essai par niveau, une seule série', async () => {
    const db = openDb(`test-${Math.random()}`)
    await preparePuzzles(db, today, () => Promise.resolve(many))
    for (const id of ['moyen', 'difficile'] as const) {
      const order = winning((await loadPuzzle(db, today, level(id)))?.events ?? [])
      await submitOrder(db, today, level(id), order)
      await submitOrder(db, today, level(id), [...order].reverse())
    }
    const plays = await db.plays.toArray()
    expect(plays.map((p) => p.result).sort()).toEqual(['4 sur 4', '5 sur 5'])
    expect(perfectGames(plays)).toBe(2)
    expect((await loadPuzzle(db, today, easy))?.answer).toBeUndefined()
    expect(gameStats(orderPlays(plays), 'remets-dans-l-ordre', today)).toMatchObject({ daysPlayed: 1, streaks: { current: 1 } })
    await db.delete()
  })

  it('garde la partie commencée avant les niveaux', async () => {
    const db = openDb(`test-${Math.random()}`)
    await db.settings.put({ key: 'order', value: { day: today, events, answer: [0, 1, 2] } })
    await preparePuzzles(db, today, () => Promise.resolve(many))
    expect(await loadPuzzle(db, today, easy)).toEqual({ day: today, events, answer: [0, 1, 2] })
    await db.delete()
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

  it('reprend les événements de la carte « Ce jour-là » même hors ligne', async () => {
    await db.settings.put({ key: 'packet', value: { day: today, news: [], events, previous: [] } })
    const fetcher = vi.fn()
    fetcher.mockRejectedValue(new Error('hors ligne'))
    await expect(preparePuzzles(db, today, fetcher)).rejects.toThrow('hors ligne')
    expect(new Set((await loadPuzzle(db, today, easy))?.events.map((e) => e.year))).toEqual(new Set([1200, 1800, 1950]))
  })

  it('sans paquet du jour, demande les événements une fois puis garde la partie', async () => {
    await db.settings.put({ key: 'packet', value: { day: addDays(today, -1), news: [], events: [event(1), event(2), event(3)], previous: [] } })
    const fetcher = vi.fn().mockResolvedValue(events)
    await preparePuzzles(db, today, fetcher)
    const first = await loadPuzzle(db, today, easy)
    await preparePuzzles(db, today, fetcher)
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('12-26')
    expect(await loadPuzzle(db, today, easy)).toEqual(first)
    expect(await loadPuzzle(db, addDays(today, 1), easy)).toBeNull()
  })

  it('signale un jour injouable et laisse passer l’erreur de réseau', async () => {
    await expect(preparePuzzles(db, today, () => Promise.reject(new Error('hors ligne')))).rejects.toThrow('hors ligne')
    expect(await loadPuzzle(db, today, easy)).toBeNull()
    await preparePuzzles(db, today, () => Promise.resolve(events.slice(0, 1)))
    expect((await loadPuzzle(db, today, easy))?.events).toEqual([])
    await submitOrder(db, today, easy, [])
    expect(await db.plays.count()).toBe(0)
  })

  it('n’accepte qu’un essai par jour', async () => {
    await preparePuzzles(db, today, () => Promise.resolve(events))
    const order = winning((await loadPuzzle(db, today, easy))?.events ?? [])
    const lost = [...order].reverse()
    await submitOrder(db, today, easy, lost)
    await submitOrder(db, today, easy, order)
    const plays = await db.plays.toArray()
    expect(plays.map((p) => p.result)).toEqual(['1 sur 3'])
    expect((await loadPuzzle(db, today, easy))?.answer).toEqual(lost)
    expect(perfectGames(plays)).toBe(0)
  })

  it('compte les sans-faute, sans toucher à la journée des autres jeux', async () => {
    await preparePuzzles(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, easy, winning((await loadPuzzle(db, today, easy))?.events ?? []))
    const plays = await db.plays.toArray()
    expect(perfectGames(plays)).toBe(1)
    expect(await db.days.count()).toBe(0)
    expect(completeDays(plays, await db.days.toArray()).size).toBe(0)
  })

  it('reste « déjà joué » après l’import d’une sauvegarde', async () => {
    await preparePuzzles(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, easy, [0, 1, 2])
    const before = await db.plays.toArray()
    await importBackup(db, await exportBackup(db), today)
    expect(await db.plays.toArray()).toEqual(before)
    await preparePuzzles(db, today, () => Promise.resolve(events))
    await submitOrder(db, today, easy, winning((await loadPuzzle(db, today, easy))?.events ?? []))
    expect(await db.plays.toArray()).toEqual(before)
  })
})
