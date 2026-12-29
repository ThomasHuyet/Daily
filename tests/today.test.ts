import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB } from '../src/games/db'
import { addDays } from '../src/lib/days'
import { exportBackup, importBackup, readBackup } from '../src/settings/backup'
import { loadTodayCard, saveTodayCard } from '../src/settings/settings'
import { FACTS } from '../src/today/facts'
import { pickOfDay } from '../src/today/pick'
import { QUOTES } from '../src/today/quotes'

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '')

describe('contenu du jour', () => {
  const list = ['a', 'b', 'c']

  it('donne le même contenu pour la même date', () => {
    expect(pickOfDay(list, '2026-12-25')).toBe(pickOfDay(list, '2026-12-25'))
  })

  it('change chaque jour et montre toute la liste avant de boucler', () => {
    const days = Array.from({ length: 6 }, (_, i) => pickOfDay(list, addDays('2026-12-30', i)))
    expect(new Set(days.slice(0, 3)).size).toBe(3)
    expect(days.slice(3)).toEqual(days.slice(0, 3))
  })

  it('marche avant la date de départ et avec une liste vide', () => {
    expect(list).toContain(pickOfDay(list, '2020-02-29'))
    expect(pickOfDay([], '2026-12-25')).toBeUndefined()
  })
})

describe('listes', () => {
  it('contiennent au moins 60 citations et 60 faits', () => {
    expect(QUOTES.length).toBeGreaterThanOrEqual(60)
    expect(FACTS.length).toBeGreaterThanOrEqual(60)
  })

  it('n’ont aucune ligne sans source en https', () => {
    for (const q of QUOTES) {
      expect(q.author && q.work && q.text, q.text).toBeTruthy()
      expect(q.url).toMatch(/^https:\/\//)
    }
    for (const f of FACTS) {
      expect(f.source && f.text, f.text).toBeTruthy()
      expect(f.url).toMatch(/^https:\/\//)
    }
  })

  it('n’ont pas de doublon', () => {
    expect(new Set(QUOTES.map((q) => fold(q.text))).size).toBe(QUOTES.length)
    expect(new Set(FACTS.map((f) => fold(f.text))).size).toBe(FACTS.length)
  })

  it('restent courtes, pour tenir sur un téléphone', () => {
    for (const { text } of [...QUOTES, ...FACTS]) expect(text.length, text).toBeLessThanOrEqual(280)
  })

  it('ont au plus 5 citations par auteur, mort depuis plus de 100 ans', () => {
    const count = new Map<string, number>()
    for (const q of QUOTES) {
      count.set(q.author, (count.get(q.author) ?? 0) + 1)
      expect(q.died, q.author).toBeLessThan(1926)
    }
    for (const [author, n] of count) expect(n, author).toBeLessThanOrEqual(5)
  })
})

describe('réglage de la carte', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('affiche la citation, le fait et la question par défaut', async () => {
    expect(await loadTodayCard(db)).toEqual({ quote: true, fact: true, question: true })
  })

  it('est conservé après export et import', async () => {
    await saveTodayCard(db, { quote: false, fact: true, question: false })
    const read = readBackup(JSON.stringify(await exportBackup(db)))
    await saveTodayCard(db, { quote: true, fact: false, question: true })
    if (!read.ok) throw new Error(read.error)
    await importBackup(db, read.backup)
    expect(await loadTodayCard(db)).toEqual({ quote: false, fact: true, question: false })
  })

  it('laisse lisible une sauvegarde d’avant la carte', () => {
    expect(readBackup(JSON.stringify({ app: 'daily', version: 1, exportedAt: '2026-12-17T12:00:00.000Z', plays: [] })).ok).toBe(true)
  })
})
