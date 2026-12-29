import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB } from '../src/games/db'
import { addDays } from '../src/lib/days'
import { buildCards, shareOf, titleSize } from '../src/packet/cards'
import { APP_URL, messageOf } from '../src/packet/share'
import { questionOfWeek, QUESTIONS } from '../src/question/questions'
import { markFlipped, wasFlipped } from '../src/question/store'
import { loadTodayCard } from '../src/settings/settings'
import { FACTS } from '../src/today/facts'
import { QUOTES } from '../src/today/quotes'

const monday = '2027-01-11'

describe('question de la semaine', () => {
  it('reste la même du lundi au dimanche et change le lundi', () => {
    const week = Array.from({ length: 7 }, (_, i) => questionOfWeek(addDays(monday, i))?.id)
    expect(new Set(week).size).toBe(1)
    expect(questionOfWeek(addDays(monday, 7))?.id).not.toBe(week[0])
  })

  it('montre toutes les questions avant de recommencer', () => {
    const ids = Array.from({ length: QUESTIONS.length * 2 }, (_, i) => questionOfWeek(addDays('2026-12-28', i * 7))?.id)
    expect(ids.slice(0, QUESTIONS.length)).toEqual(QUESTIONS.map((q) => q.id))
    expect(ids.slice(QUESTIONS.length)).toEqual(ids.slice(0, QUESTIONS.length))
  })

  it('marche avant la date de départ et avec une liste vide', () => {
    expect(QUESTIONS).toContain(questionOfWeek('2026-02-28'))
    expect(questionOfWeek(monday, [])).toBeUndefined()
  })

  it('a douze questions, deux réponses différentes et des sources en https', () => {
    expect(QUESTIONS).toHaveLength(12)
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(12)
    for (const q of QUESTIONS) {
      expect(q.text).toMatch(/\?$/)
      expect(q.sides[0].stance, q.id).not.toBe(q.sides[1].stance)
      expect(q.sources.length, q.id).toBeGreaterThan(0)
      for (const s of q.sources) expect(s.url).toMatch(/^https:\/\//)
      expect(titleSize(q.text.length)).toBeTruthy()
    }
  })
})

describe('place dans le paquet', () => {
  const question = questionOfWeek(monday)
  const kinds = (questionSeen: boolean, withQuestion = true) =>
    buildCards({ day: monday, news: [], events: [], quote: QUOTES[0], fact: FACTS[0], question: withQuestion ? question : undefined, questionSeen }).map((c) => c.kind)

  it('en deuxième, puis en dernier une fois retournée', () => {
    expect(kinds(false)).toEqual(['quote', 'question', 'fact', 'end'])
    expect(kinds(true)).toEqual(['quote', 'fact', 'question', 'end'])
    expect(kinds(false, false)).toEqual(['quote', 'fact', 'end'])
  })

  it('partage la question, les deux positions et le lien de Daily', () => {
    const card = buildCards({ day: monday, news: [], events: [], question: QUESTIONS[0] })[0]
    const shared = card && shareOf(card)
    if (!shared) throw new Error('rien à partager')
    const message = messageOf(shared)
    expect(message).toContain('A-t-on le droit de mentir')
    expect(message).toContain('Kant, non : ')
    expect(message).toContain('Benjamin Constant, si : ')
    expect(message.endsWith(`La question de la semaine est sur Daily : ${APP_URL}`)).toBe(true)
  })
})

describe('carte retournée', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('ne bouge pas le jour même, passe en dernier jusqu’au dimanche, puis la suivante revient devant', async () => {
    expect(await wasFlipped(db, monday)).toBe(false)
    await markFlipped(db, monday)
    expect(await wasFlipped(db, monday)).toBe(false)
    expect(await wasFlipped(db, addDays(monday, 1))).toBe(true)
    // La retourner encore dans la semaine ne la ramène pas devant.
    await markFlipped(db, addDays(monday, 2))
    expect(await wasFlipped(db, addDays(monday, 2))).toBe(true)
    expect(await wasFlipped(db, addDays(monday, 6))).toBe(true)
    expect(await wasFlipped(db, addDays(monday, 7))).toBe(false)
  })

  it('un réglage enregistré avant la question garde ses choix et affiche la question', async () => {
    await db.settings.put({ key: 'today', value: { quote: false, fact: true } })
    expect(await loadTodayCard(db)).toEqual({ quote: false, fact: true, question: true })
  })
})
