import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openDb, type DailyDB, type StoredHeadline } from '../src/games/db'
import { loadDismissed, tally } from '../src/news/dismissed'
import { headlinesSince } from '../src/news/store'
import { subjectOf } from '../src/news/subjects'
import { dismiss, explain, restore } from '../src/packet/dismiss'
import { loadPacket, preparePacket } from '../src/packet/store'
import { backupSchema, exportBackup, importBackup } from '../src/settings/backup'
import { loadFavorites, loadSources, saveSources, toggleFavorite } from '../src/settings/settings'

const now = new Date('2026-12-26T12:00:00Z')
const today = '2026-12-26'
const later = (days: number) => new Date(now.getTime() + days * 86_400_000)
// Titres fictifs.
const news = (topic: string, title: string, hoursAgo = 3, source = 'Basta!'): StoredHeadline => {
  const link = `https://exemple.test/${encodeURIComponent(title)}`
  return { id: `${topic}:${link}`, topic, title, link, summary: 'Intro', publishedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(), source, lang: 'fr', day: today, read: false }
}
const alone = (h: StoredHeadline) => subjectOf([], h)

let db: DailyDB
beforeEach(() => {
  db = openDb(`test-${Math.random()}`)
})
afterEach(async () => {
  await db.delete()
})
const visible = async (at = now, days = 7) => (await headlinesSince(db, days, at)).map((h) => h.title).sort()

describe('« Ça ne me plaît pas »', () => {
  const storm = news('france', 'La tempête Zoria traverse le pays')
  const sequel = news('monde', 'Après Zoria, les dégâts', 5)
  const other = news('monde', 'Accord fictif', 4)

  it('sans raison, masque seulement la carte et ses articles', async () => {
    await db.headlines.bulkPut([storm, sequel, other])
    await dismiss(db, alone(storm), now)
    expect(await visible()).toEqual([other.title, sequel.title])
  })

  it('« Ce sujet » masque la même actualité pendant 31 jours, y compris les articles suivants', async () => {
    await db.headlines.bulkPut([storm, sequel, other])
    const { item } = await dismiss(db, alone(storm), now)
    await explain(db, item, 'sujet', now)
    expect(await visible()).toEqual([other.title])
    expect(await visible(later(30), 60)).toEqual([other.title])
    expect(await visible(later(32), 60)).toHaveLength(3)
  })

  it('« Ce média » le retire des sources, et prévient si un thème n’en a plus', async () => {
    const science = news('ecologie', 'Forêt fictive', 3, 'The Conversation')
    await saveSources(db, ['The Conversation', 'Vie publique'])
    await db.headlines.bulkPut([science, news('economie', 'Autre article', 4, 'The Conversation'), news('france', 'Budget fictif', 2, 'Vie publique')])
    const { item } = await dismiss(db, alone(science), now)
    const orphans = await explain(db, item, 'media', now)
    expect(await loadSources(db)).toEqual(['Vie publique'])
    expect(orphans).toContain('Tech')
    expect(orphans).not.toContain('Politique France')
    expect(await visible()).toEqual(['Budget fictif'])

    await restore(db, item.link)
    expect((await loadSources(db)).sort()).toEqual(['The Conversation', 'Vie publique'])
    expect(await visible()).toHaveLength(3)
    expect(await loadDismissed(db)).toEqual([])
  })

  it('remplace la carte dans le paquet sans déplacer les autres, et « Annuler » rend le paquet d’origine', async () => {
    const titles = async () => (await loadPacket(db))!.news.map((h) => h.title)
    await db.headlines.bulkPut(['france', 'monde', 'tech', 'sciences', 'economie', 'ecologie', 'culture'].map((t, i) => news(t, `Titre ${t}`, i + 1)))
    await preparePacket(db, today, now)
    const before = await titles()
    expect(before).toHaveLength(5)
    const second = (await loadPacket(db))!.news[1]!
    const { item, packet } = await dismiss(db, alone(second), now)
    const after = await titles()
    expect(after).toHaveLength(5)
    expect(before).not.toContain(after[1])
    expect(after.filter((_, i) => i !== 1)).toEqual(before.filter((_, i) => i !== 1))
    await restore(db, item.link, packet)
    expect(await titles()).toEqual(before)
  })

  it('écarter la dernière carte disponible laisse un paquet vide, pas la carte refusée', async () => {
    await db.headlines.put(storm)
    await preparePacket(db, today, now)
    await dismiss(db, alone(storm), now)
    expect((await loadPacket(db))?.news).toEqual([])
  })

  it('compte les cartes gardées et écartées, par thème et par média', async () => {
    await toggleFavorite(db, other, now)
    await dismiss(db, alone(storm), now)
    await dismiss(db, alone(news('monde', 'Autre titre', 1, 'Global Voices')), now)
    const [kept, out] = [await loadFavorites(db), await loadDismissed(db)]
    expect(tally(kept, out, 'topic')).toEqual([
      { name: 'monde', kept: 1, dismissed: 1 },
      { name: 'france', kept: 0, dismissed: 1 },
    ])
    expect(tally(kept, out, 'source')[0]).toEqual({ name: 'Basta!', kept: 1, dismissed: 1 })
  })

  it('part dans la sauvegarde et en revient ; une ancienne sauvegarde reste lisible', async () => {
    await dismiss(db, alone(storm), now)
    const backup = backupSchema.parse(JSON.parse(JSON.stringify(await exportBackup(db, now))))
    await importBackup(db, { ...backup, dismissed: undefined }, today)
    expect(await loadDismissed(db)).toEqual([])
    await importBackup(db, backup, today)
    expect((await loadDismissed(db)).map((d) => d.title)).toEqual([storm.title])
  })
})
