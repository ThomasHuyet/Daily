import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB, type StoredHeadline } from '../src/games/db'
import { markAllRead, markRead } from '../src/news/store'
import { exportBackup, importBackup } from '../src/settings/backup'
import { loadFavorites, loadInterests, loadTopicSettings, saveInterests, saveTopicSettings, toggleFavorite } from '../src/settings/settings'

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})

// Titres fictifs.
const headline = (topic: string, n: number): StoredHeadline => ({
  id: `${topic}:https://exemple.test/article-${n}`,
  topic,
  title: `Titre fictif ${n}`,
  link: `https://exemple.test/article-${n}`,
  summary: '',
  publishedAt: '2026-12-20T08:00:00.000Z',
  source: 'Média fictif',
  lang: 'fr',
  day: '2026-12-20',
  read: false,
})

describe('ordre des onglets', () => {
  it('suit l’ordre enregistré, les sujets jamais réglés à la fin', async () => {
    await saveTopicSettings(db, [
      { id: 'sport', followed: true, keywords: [] },
      { id: 'tech', followed: true, keywords: [] },
    ])
    const ids = (await loadTopicSettings(db)).map((t) => t.id)
    expect(ids.slice(0, 2)).toEqual(['sport', 'tech'])
    expect(ids).toHaveLength(7)
    expect(ids[2]).toBe('france')
  })
})

describe('intérêts', () => {
  it('enregistre les mots-clés sans doublon ni vide', async () => {
    expect(await loadInterests(db)).toEqual([])
    await saveInterests(db, ['IA', ' F1 ', 'IA', ''])
    expect(await loadInterests(db)).toEqual(['IA', 'F1'])
  })
})

describe('favoris', () => {
  it('ajoute en tête puis retire un article, reconnu par son lien', async () => {
    const now = new Date('2026-12-20T09:00:00Z')
    await toggleFavorite(db, headline('tech', 1), now)
    await toggleFavorite(db, headline('monde', 2), now)
    expect((await loadFavorites(db)).map((f) => f.title)).toEqual(['Titre fictif 2', 'Titre fictif 1'])
    await toggleFavorite(db, headline('sciences', 1), now)
    expect((await loadFavorites(db)).map((f) => f.title)).toEqual(['Titre fictif 2'])
  })

  it('entre dans la sauvegarde avec les intérêts', async () => {
    await toggleFavorite(db, headline('tech', 1), new Date('2026-12-20T09:00:00Z'))
    await saveInterests(db, ['Mars'])
    const backup = await exportBackup(db)
    const other = openDb(`test-${Math.random()}`)
    await importBackup(other, backup)
    expect(await loadFavorites(other)).toHaveLength(1)
    expect(await loadInterests(other)).toEqual(['Mars'])
    await other.delete()
  })
})

describe('lu / non lu', () => {
  it('marque un article lu dans tous ses sujets, et tout un onglet d’un coup', async () => {
    await db.headlines.bulkAdd([headline('tech', 1), headline('sciences', 1), headline('tech', 2), headline('tech', 3)])
    await markRead(db, 'https://exemple.test/article-1')
    expect((await db.headlines.filter((h) => h.read).toArray()).map((h) => h.topic).sort()).toEqual(['sciences', 'tech'])
    await markAllRead(db, ['https://exemple.test/article-2'])
    expect(await db.headlines.filter((h) => !h.read).count()).toBe(1)
  })
})

describe('mots-clés en mot entier', () => {
  it('trouve le mot, son pluriel, sans accent ni casse, mais pas un mot qui le contient', async () => {
    const { matchesKeywords } = await import('../src/settings/settings')
    expect(matchesKeywords('Ce que change l’IA', ['ia'])).toBe(true)
    expect(matchesKeywords('Les médias en crise', ['IA'])).toBe(false)
    expect(matchesKeywords('Trois voitures électriques', ['voiture'])).toBe(true)
    expect(matchesKeywords('Mission vers Mars', ['mars'])).toBe(true)
    expect(matchesKeywords('Marseille gagne', ['Mars'])).toBe(false)
    expect(matchesKeywords('Le prix de l’Élysée', ['elysee'])).toBe(true)
    expect(matchesKeywords('Intelligence artificielle : la loi', ['intelligence artificielle'])).toBe(true)
    expect(matchesKeywords('C++ et Rust', ['c++'])).toBe(true)
  })
})
