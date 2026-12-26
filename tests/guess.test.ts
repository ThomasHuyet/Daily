import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pickEvents, type HistoricEvent } from '../src/events/event'
import { openDb, type DailyDB } from '../src/games/db'
import { gameStats } from '../src/games/stats'
import { easyQuestion, fullDate, GUESS_GAME, GUESS_LEVELS, guessPlays, mediumQuestion, questionDays, shareText } from '../src/guess/puzzle'
import { foundGames, loadGuess, prepareGuesses, submitGuess } from '../src/guess/store'
import { addDays } from '../src/lib/days'

const today = '2026-12-26'
const [easy, medium] = GUESS_LEVELS
// Événements fictifs.
const event = (year: number, text = `Événement ${year}`): HistoricEvent => ({ year, text, url: `https://fr.wikipedia.org/wiki/Fictif_${Math.abs(year)}` })
const many = [1200, 1500, 1800, 1900, 1900, 1950, 1955, 1960, 1965, 1970, 1990].map((y, i) => event(y, `Fait ${i}`))

describe('questions de « Que s’est-il passé ? »', () => {
  it('propose quatre événements, un seul de la bonne année, chaque jour de l’année', () => {
    const card = pickEvents(many)
    for (let i = 0; i < 366; i++) {
      const day = addDays('2026-12-01', i)
      for (const q of [easyQuestion(many, day), mediumQuestion(many, day)]) {
        expect(new Set(q?.choices).size).toBe(4)
        const good = q?.choices[q.good]
        expect(q?.choices.filter((e) => e.year === good?.year)).toHaveLength(1)
      }
      const q = easyQuestion(many, day)
      expect(card).toContain(q?.choices[q.good])
      const years = mediumQuestion(many, day)?.choices.map((e) => e.year) ?? []
      expect(Math.max(...years) - Math.min(...years)).toBeLessThanOrEqual(50)
    }
  })

  it('refuse un jour sans assez d’événements', () => {
    expect(easyQuestion([], today)).toBeNull()
    expect(easyQuestion(many.slice(0, 3), today)).toBeNull()
    expect(mediumQuestion([1200, 1210, 1220, 1230].map((y) => event(y)), today)).toBeNull()
    expect(mediumQuestion([event(1000), event(1200), event(1400), event(1600)], today)).toBeNull()
  })

  it('tire la date hier pour « Facile », un autre jour pour « Moyen »', () => {
    expect(questionDays(easy, '2027-01-01')).toEqual(['12-31'])
    const drawn = new Set<string>()
    for (let i = 0; i < 366; i++) {
      const day = addDays('2026-12-01', i)
      const days = questionDays(medium, day)
      expect(days).toHaveLength(3)
      expect(days).not.toContain(day.slice(5))
      expect(days).not.toContain(addDays(day, -1).slice(5))
      drawn.add(days[0] ?? '')
    }
    expect(drawn.size).toBeGreaterThan(355)
  })

  it('écrit la date, et partage sans rien révéler', () => {
    expect(fullDate('11-21', 1990)).toBe('21 novembre 1990')
    expect(fullDate('10-01', 2007)).toBe('1er octobre 2007')
    expect(fullDate('02-29', -44)).toBe('29 février 44 av. J.-C.')
    expect(shareText(today, medium, true)).toBe('Picore, « Que s’est-il passé ? » du 26 décembre\nMoyen : trouvé ✓')
    expect(shareText(today, easy, false)).toContain('Facile : raté ✗')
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

  it('demande les événements une seule fois et garde la partie', async () => {
    const fetcher = vi.fn().mockResolvedValue(many)
    await prepareGuesses(db, today, fetcher)
    const first = await loadGuess(db, today, medium)
    await prepareGuesses(db, today, fetcher)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenCalledWith('12-25')
    expect(await loadGuess(db, today, medium)).toEqual(first)
    expect(await loadGuess(db, addDays(today, 1), medium)).toBeNull()
  })

  it('un niveau en échec n’empêche pas l’autre', async () => {
    const fetcher = (monthDay: string) => (monthDay === '12-25' ? Promise.reject(new Error('hors ligne')) : Promise.resolve(many))
    await expect(prepareGuesses(db, today, fetcher)).rejects.toThrow('hors ligne')
    expect(await loadGuess(db, today, easy)).toBeNull()
    expect((await loadGuess(db, today, medium))?.question).toBeDefined()
  })

  it('essaie un autre jour s’il manque des événements, puis renonce', async () => {
    const [first, second] = questionDays(medium, today)
    await prepareGuesses(db, today, (d) => Promise.resolve(d === first ? [] : many))
    expect((await loadGuess(db, today, medium))?.question?.monthDay).toBe(second)
    const next = addDays(today, 1)
    await prepareGuesses(db, next, () => Promise.resolve([]))
    expect(await loadGuess(db, next, medium)).toEqual({ day: next })
    await submitGuess(db, next, medium, 0)
    expect(await db.plays.count()).toBe(0)
  })

  it('un essai par niveau, une seule série', async () => {
    await prepareGuesses(db, today, () => Promise.resolve(many))
    const good = async (level: (typeof GUESS_LEVELS)[number]) => (await loadGuess(db, today, level))?.question?.good ?? -1
    await submitGuess(db, today, easy, await good(easy))
    await submitGuess(db, today, medium, ((await good(medium)) + 1) % 4)
    await submitGuess(db, today, medium, await good(medium))
    const plays = await db.plays.toArray()
    expect(plays.map((p) => p.result).sort()).toEqual(['Raté', 'Trouvé'])
    expect(foundGames(plays)).toBe(1)
    expect(await db.days.count()).toBe(0)
    expect(gameStats(guessPlays(plays), GUESS_GAME.id, today)).toMatchObject({ daysPlayed: 1, streaks: { current: 1 } })
  })
})
