import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB, type StoredHeadline } from '../src/games/db'
import { homeThemes, profileName, PROFILES, themesOf } from '../src/news/profiles'
import { MEDIAS, TOPICS } from '../src/news/sources'
import { subjectOf } from '../src/news/subjects'
import { buildCards } from '../src/packet/cards'
import { dismiss } from '../src/packet/dismiss'
import { chooseProfile } from '../src/packet/profile'
import { selectNews } from '../src/packet/select'
import { loadPacket, preparePacket } from '../src/packet/store'
import { backupSchema, exportBackup, importBackup } from '../src/settings/backup'
import { loadProfile, loadTopicSettings, saveTopicSettings } from '../src/settings/settings'

const now = new Date('2026-12-26T12:00:00Z')
const today = '2026-12-26'
// Titres fictifs, sans mot en commun.
const news = (topic: string, title: string, hoursAgo = 3, source = 'The Conversation'): StoredHeadline => {
  const link = `https://exemple.test/${encodeURIComponent(title)}`
  return { id: `${topic}:${link}`, topic, title, link, summary: 'Intro', publishedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(), source, lang: 'fr', day: today, read: false }
}
const topics = TOPICS.map((t) => t.id)
const ALL = topics.flatMap((t, i) => ['Alpha', 'Bravo', 'Delta'].map((w, j) => news(t, `${w}${t} fictif`, i + j * 20 + 1)))
const ecology = ['ecologie', 'sciences', 'economie']
const themesIn = (list: readonly StoredHeadline[]) => list.map((h) => h.topic)

describe('profils', () => {
  it('ne citent que des thèmes et des médias qui existent', () => {
    for (const p of PROFILES) {
      expect(p.topics.every((t) => topics.includes(t))).toBe(true)
      expect(p.sources.every((s) => MEDIAS.some((m) => m.name === s))).toBe(true)
    }
  })

  it('se combinent en alternant leurs thèmes, sans doublon', () => {
    expect(themesOf({ profiles: ['ecologie', 'politique'], topics: [] })).toEqual(['ecologie', 'politique-france', 'sciences', 'politique-internationale', 'economie', 'france'])
    expect(profileName({ profiles: ['ecologie', 'politique'], topics: [] })).toBe('Écologie + Politique')
  })

  it('« Curieux », ou un profil dont aucun thème n’est suivi, donne tous les thèmes suivis', () => {
    expect(homeThemes({ profiles: [], topics: [] }, ['monde', 'tech'])).toEqual(['monde', 'tech'])
    expect(homeThemes({ profiles: ['ecologie'], topics: [] }, ['monde'])).toEqual(['monde'])
  })
})

describe('les cinq cartes de l’accueil', () => {
  it('quatre cartes des thèmes du profil, puis une d’ailleurs', () => {
    const cards = selectNews(ALL, { now, topics, themes: ecology })
    expect(cards).toHaveLength(5)
    expect(themesIn(cards.slice(0, 4)).every((t) => ecology.includes(t))).toBe(true)
    expect(new Set(themesIn(cards.slice(0, 3))).size).toBe(3)
    expect(ecology).not.toContain(cards[4]!.topic)
  })

  it('avec plus de thèmes que de cartes, passe d’abord ceux de la veille non montrés', () => {
    const themes = ['france', 'monde', 'tech', 'ecologie', 'economie', 'culture']
    const first = selectNews(ALL, { now, topics: themes, themes: themes.slice(0, 5) })
    const second = selectNews(ALL, { now, topics: themes, themes: themes.slice(0, 5), previous: first })
    const missed = themes.slice(0, 5).filter((t) => !themesIn(first).includes(t))
    expect(missed).not.toEqual([])
    expect(themesIn(second)).toEqual(expect.arrayContaining(missed))
  })

  it('à égalité, préfère un média du profil, sauf en politique', () => {
    const pick = (topic: string) => selectNews([news(topic, 'Récent', 1, 'Global Voices'), news(topic, 'Ancien', 5, 'Basta!')], { now, topics, themes: [topic], favored: ['Basta!'] })[0]?.title
    expect(pick('ecologie')).toBe('Ancien')
    expect(pick('politique-france')).toBe('Récent')
  })

  it('complète avec d’autres thèmes si ceux du profil manquent d’articles, et le dit sur la carte', () => {
    const list = [news('ecologie', 'Seul'), news('monde', 'Ailleurs'), news('tech', 'Plus loin')]
    const cards = selectNews(list, { now, topics, themes: ecology })
    expect(cards).toHaveLength(3)
    const labels = buildCards({ day: today, news: cards, themes: ecology, events: [] }).map((c) => [c.label, c.kind === 'news' && c.topic])
    expect(labels.slice(0, 3)).toEqual([['Le sujet du jour', 'Écologie'], ['Pour changer', 'Monde'], ['Pour changer', 'Tech']])
  })
})

describe('changer de profil', () => {
  let db: DailyDB
  beforeEach(async () => {
    db = openDb(`test-${Math.random()}`)
    await db.headlines.bulkPut(ALL)
  })
  afterEach(async () => {
    await db.delete()
  })
  const packetThemes = async () => themesIn((await loadPacket(db))!.news)
  const outside = async () => (await packetThemes()).filter((t) => !ecology.includes(t)).length

  it('recompose le paquet du jour et suit les thèmes du profil', async () => {
    await saveTopicSettings(db, (await loadTopicSettings(db)).map((t) => ({ ...t, followed: t.id !== 'ecologie' })))
    await preparePacket(db, today, now)
    await chooseProfile(db, { profiles: ['ecologie'], topics: [] }, now)
    expect((await loadTopicSettings(db)).find((t) => t.id === 'ecologie')?.followed).toBe(true)
    expect(await packetThemes()).toContain('ecologie')
    expect(await outside()).toBe(1)
  })

  it('écarter une carte garde quatre cartes du profil et une d’ailleurs', async () => {
    await preparePacket(db, today, now)
    await chooseProfile(db, { profiles: ['ecologie'], topics: [] }, now)
    for (const i of [0, 2, 4]) {
      await dismiss(db, subjectOf([], (await loadPacket(db))!.news[i]!), now)
      expect(await packetThemes()).toHaveLength(5)
      expect(await outside()).toBe(1)
    }
  })

  it('garde le paquet affiché si rien ne peut le remplacer', async () => {
    await preparePacket(db, today, now)
    const before = await packetThemes()
    await db.headlines.clear()
    await chooseProfile(db, { profiles: ['politique'], topics: [] }, now)
    expect(await packetThemes()).toEqual(before)
  })

  it('part dans la sauvegarde et en revient', async () => {
    const own = { profiles: [], topics: ['monde', 'tech', 'culture'] }
    await chooseProfile(db, own, now)
    const backup = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db, now))))
    await importBackup(db, { ...backup, profile: undefined }, today)
    expect((await loadProfile(db)).topics).toEqual([])
    await importBackup(db, backup, today)
    expect(await loadProfile(db)).toEqual(own)
  })
})
