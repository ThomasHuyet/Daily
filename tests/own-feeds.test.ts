import 'fake-indexeddb/auto'
import { liveQuery } from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDb, type DailyDB } from '../src/games/db'
import type { FeedResponse, Headline } from '../src/news/headline'
import { addFeed, fetchFeed, loadCode, loadFeeds, loadReading, MAX_FEEDS, pauseFeed, removeFeed, saveCode } from '../src/news/ownFeeds'
import { headlinesSince, refreshTopic, WEEK } from '../src/news/store'
import { loadEdition } from '../src/news/useEdition'
import { dismiss, explain, restore } from '../src/packet/dismiss'
import { exportBackup, importBackup, readBackup } from '../src/settings/backup'
import { loadFavorites, loadTopicSettings, saveSources, saveTopicSettings, toggleFavorite } from '../src/settings/settings'
import { presentation } from '../src/subjects/text'
import { groupSubjects } from '../src/news/subjects'
import { loadSubjects } from '../src/news/useSubjects'

const now = new Date('2026-12-26T12:00:00Z')
const today = '2026-12-26'
const article = (title: string, source = 'Nom du flux'): Headline => ({ title, link: `https://club.example/${title}`, summary: '', publishedAt: '2026-12-26T08:00:00Z', source, lang: 'fr' })
const feed = { url: 'https://club.example/rss', name: 'Mon club', topic: 'sport' }
const read = async (): Promise<FeedResponse> => ({ name: 'Nom du flux', headlines: [article('Victoire')] })
const nothing = async (topic: string) => ({ topic, headlines: [], failed: [] })

let db: DailyDB
let count = 0
beforeEach(() => {
  db = openDb(`flux-${count++}`)
})
afterEach(async () => {
  vi.unstubAllGlobals()
  await db.delete()
})

describe('ajouter un flux', () => {
  it('le garde sur l’appareil et suit son thème', async () => {
    await saveTopicSettings(db, [{ id: 'sport', followed: false, keywords: [] }])
    expect(await addFeed(db, feed)).toBeUndefined()
    expect(await loadFeeds(db)).toEqual([{ ...feed, paused: false }])
    expect((await loadTopicSettings(db)).find((t) => t.id === 'sport')?.followed).toBe(true)
  })

  it('refuse un doublon, le nom d’une autre source, un thème inconnu et une adresse sans https', async () => {
    await addFeed(db, feed)
    expect(await addFeed(db, { ...feed, name: 'Autre' })).toContain('déjà dans ta liste')
    expect(await addFeed(db, { ...feed, url: 'https://b.example/', name: 'mon CLUB ' })).toContain('porte déjà ce nom')
    expect(await addFeed(db, { ...feed, url: 'https://b.example/', name: 'Basta!' })).toContain('porte déjà ce nom')
    expect(await addFeed(db, { url: 'https://b.example/', name: 'B', topic: '' })).toContain('un thème')
    expect(await addFeed(db, { url: 'http://b.example/', name: 'B', topic: 'sport' })).toBeDefined()
    expect(await loadFeeds(db)).toHaveLength(1)
  })

  it('s’arrête à dix', async () => {
    for (let i = 0; i < MAX_FEEDS; i++) expect(await addFeed(db, { url: `https://${i}.example/`, name: `F${i}`, topic: 'sport' })).toBeUndefined()
    expect(await addFeed(db, feed)).toContain('10 flux')
  })

  it('explique un échec', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ error: 'page' }, { status: 422 }))
    await expect(fetchFeed('https://club.example/', '')).rejects.toThrow('une page web, pas un flux')
    vi.stubGlobal('fetch', () => Promise.reject(new Error('hors ligne')))
    await expect(fetchFeed('https://club.example/', '')).rejects.toThrow('Vérifie ta connexion')
  })
})

describe('articles d’un flux ajouté', () => {
  it('portent le nom choisi et l’étiquette « Ton flux »', async () => {
    await addFeed(db, feed)
    await refreshTopic(db, 'sport', nothing, now, read)
    const [h] = await headlinesSince(db, WEEK, now)
    expect(h).toMatchObject({ title: 'Victoire', source: 'Mon club', topic: 'sport', own: true })
    expect(presentation('Mon club', false, true)).toBe('Ton flux')
    expect(presentation('Mon club', true, true)).toBe('Mon club : ton flux')
  })

  it('s’affichent dès leur arrivée, sans rouvrir la page', async () => {
    await addFeed(db, feed)
    const counts: number[] = []
    const watching = liveQuery(() => loadSubjects(db, WEEK, now)).subscribe((subjects) => void counts.push(subjects.length))
    await vi.waitFor(() => expect(counts).toEqual([0]))
    await refreshTopic(db, 'sport', nothing, now, read)
    await vi.waitFor(() => expect(counts.at(-1)).toBe(1))
    watching.unsubscribe()
  })

  it('un flux en panne est signalé sans bloquer le thème', async () => {
    await addFeed(db, feed)
    await refreshTopic(db, 'sport', async (topic) => ({ topic, headlines: [article('Analyse', 'The Conversation')], failed: [] }), now, () => Promise.reject(new Error('panne')))
    expect((await headlinesSince(db, WEEK, now)).map((h) => h.title)).toEqual(['Analyse'])
    expect((await db.editions.get('sport'))?.failed).toEqual(['Mon club'])
  })

  it('un thème sans aucun média coché vit avec ce seul flux', async () => {
    await saveSources(db, [])
    await addFeed(db, { ...feed, topic: 'ia' })
    const urls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url)
      return Response.json(await read())
    })
    expect(await loadEdition(db, today)).toBe(true)
    expect(urls).toEqual(['/api/flux'])
    expect((await loadReading(db)).covers('ia')).toBe(true)
    expect((await db.headlines.toArray()).map((h) => h.topic)).toEqual(['ia'])
  })

  it('en pause, ils sont masqués et le flux n’est plus lu', async () => {
    await addFeed(db, feed)
    await refreshTopic(db, 'sport', nothing, now, read)
    await pauseFeed(db, feed.url, true)
    expect(await headlinesSince(db, WEEK, now)).toEqual([])
    const reader = vi.fn(read)
    await refreshTopic(db, 'sport', nothing, now, reader)
    expect(reader).not.toHaveBeenCalled()
    await pauseFeed(db, feed.url, false)
    expect(await headlinesSince(db, WEEK, now)).toHaveLength(1)
  })

  it('retirer le flux les efface, sauf les favoris', async () => {
    await addFeed(db, feed)
    await refreshTopic(db, 'sport', nothing, now, read)
    const [h] = await headlinesSince(db, WEEK, now)
    await toggleFavorite(db, h!, now)
    await removeFeed(db, feed.url)
    expect(await db.headlines.count()).toBe(0)
    expect(await loadFavorites(db)).toMatchObject([{ title: 'Victoire', own: true }])
  })

  it('« Ce média » met le flux en pause, « Remettre » le relance', async () => {
    await saveSources(db, [])
    await addFeed(db, feed)
    await refreshTopic(db, 'sport', nothing, now, read)
    const [subject] = groupSubjects(await headlinesSince(db, WEEK, now))
    const { item } = await dismiss(db, subject!, now)
    expect(await explain(db, item, 'media', now)).toEqual(['Sport'])
    expect((await loadFeeds(db))[0]?.paused).toBe(true)
    await restore(db, item.link)
    expect((await loadFeeds(db))[0]?.paused).toBe(false)
  })
})

describe('code d’invitation', () => {
  it('accompagne chaque lecture, et un nouveau code fait relire les flux', async () => {
    await addFeed(db, feed)
    await saveCode(db, ' code-fictif ')
    const reader = vi.fn(read)
    await refreshTopic(db, 'sport', nothing, now, reader)
    expect(reader).toHaveBeenCalledWith(feed.url, 'code-fictif')
    expect(await db.editions.get('sport')).toBeDefined()
    await saveCode(db, 'autre')
    expect(await db.editions.get('sport')).toBeUndefined()
  })

  it('refusé par le serveur, il est oublié pour être redemandé', async () => {
    await addFeed(db, feed)
    await saveCode(db, 'ancien')
    vi.stubGlobal('fetch', async () => Response.json({ error: 'code' }, { status: 403 }))
    await refreshTopic(db, 'sport', nothing, now)
    expect(await loadCode(db)).toBe('')
    expect(await loadFeeds(db)).toHaveLength(1)
  })

  it('n’est jamais dans la sauvegarde, et reste après un import', async () => {
    await saveCode(db, 'code-fictif')
    const backup = await exportBackup(db, now)
    expect(JSON.stringify(backup)).not.toContain('code-fictif')
    await importBackup(db, backup, today)
    expect(await loadCode(db)).toBe('code-fictif')
  })
})

describe('sauvegarde', () => {
  it('reprend les flux, et refuse un fichier dont une adresse n’est pas en https', async () => {
    await addFeed(db, feed)
    const file = JSON.stringify(await exportBackup(db, now))
    const other = openDb('flux-autre')
    const result = readBackup(file)
    if (!result.ok) throw new Error(result.error)
    await importBackup(other, result.backup, today)
    expect(await loadFeeds(other)).toEqual([{ ...feed, paused: false }])
    await other.delete()
    expect(readBackup(file.replace('https://club.example/rss', 'http://club.example/rss')).ok).toBe(false)
  })
})
