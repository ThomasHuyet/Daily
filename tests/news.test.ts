import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDb, type DailyDB } from '../src/games/db'
import { recentHeadlines } from '../src/news/edition'
import type { Headline } from '../src/news/headline'
import { parseFeed } from '../src/news/parse'
import { usefulPoints } from '../src/news/points'
import { needsRefresh, purgeOld, refreshTopic } from '../src/news/store'

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
const feed = { source: 'Média fictif', topic: 'tech', lang: 'fr' as const, url: 'https://media.example/rss' }

const headline = (title: string, publishedAt: string, link = `https://media.example/${encodeURIComponent(title)}`): Headline => ({
  title,
  link,
  summary: '',
  publishedAt,
  source: 'Basta!',
  lang: 'fr',
})

describe('lecture des flux', () => {
  it('lit un flux RSS, retire le HTML et ignore les entrées invalides', () => {
    expect(parseFeed(fixture('rss.xml'), feed)).toEqual([
      {
        title: 'Un titre fictif & important',
        link: 'https://media.example/article-1',
        summary: 'Résumé fictif avec un lien .',
        publishedAt: '2026-12-17T07:30:00.000Z',
        source: 'Média fictif',
        lang: 'fr',
      },
    ])
  })

  it('lit un flux Atom', () => {
    expect(parseFeed(fixture('atom.xml'), feed)).toMatchObject([{ title: 'Une entrée Atom', link: 'https://atom.example/entree', publishedAt: '2026-12-17T10:00:00.000Z' }])
  })

  it('garde les phrases « L’essentiel » du flux Atom, sans le HTML ni ce qui répète l’introduction', () => {
    const box = '<hr><p><strong>L’ESSENTIEL</strong></p><ul><li><p><strong>Une rivière fictive déborde chaque hiver.</strong></p></li><li><p><strong>Le barrage <em>fictif</em>, construit en 1962, retient douze millions de litres.</strong></p></li></ul><p>Texte</p><ul><li>Autre liste</li></ul>'
    const entry = (content: string) =>
      `<feed><entry><title>La rivière fictive déborde</title><link href="https://media.example/a"/><summary>Chaque hiver, une rivière fictive déborde.</summary><published>2026-12-17T10:00:00Z</published><content type="html">${content.replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</content></entry></feed>`
    expect(parseFeed(entry(box), feed)[0]?.points).toEqual(['Le barrage fictif, construit en 1962, retient douze millions de litres.'])
    expect(parseFeed(entry('<p>Texte</p><ul><li>Autre liste</li></ul>'), feed)[0]).not.toHaveProperty('points')
  })

  it('écarte une phrase trop longue, ou qui renvoie à une phrase écartée', () => {
    const first = 'Le barrage retient douze millions de litres.'
    const linked = 'Pourtant, les habitants manquent toujours d’eau potable.'
    expect(usefulPoints([first, linked], 'Titre', '')).toEqual([first, linked])
    expect(usefulPoints([`${first} ${'x'.repeat(300)}`, linked], 'Titre', '')).toEqual([])
    expect(usefulPoints(['L’ampleur de ce phénomène inquiète les chercheurs.', first], 'Titre', '')).toEqual([first])
  })

  it('renvoie une liste vide pour un document qui n’est pas un flux', () => {
    expect(parseFeed('<html><body>Pas un flux</body></html>', feed)).toEqual([])
  })
})

describe('édition du jour', () => {
  const now = new Date('2026-12-17T12:00:00Z')

  it('garde les dernières 24 h, du plus récent au plus ancien', () => {
    const list = [headline('Ancien', '2026-12-16T11:00:00.000Z'), headline('Matin', '2026-12-17T08:00:00.000Z'), headline('Midi', '2026-12-17T11:00:00.000Z')]
    expect(recentHeadlines(list, now).map((h) => h.title)).toEqual(['Midi', 'Matin'])
  })

  it('retire les doublons entre médias (même titre, casse et accents compris)', () => {
    const list = [headline('Élection : résultats', '2026-12-17T10:00:00.000Z', 'https://a.example/1'), headline('election : RESULTATS', '2026-12-17T09:00:00.000Z', 'https://b.example/2')]
    expect(recentHeadlines(list, now)).toHaveLength(1)
  })
})

describe('stockage des news', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  const now = new Date('2026-12-17T12:00:00Z')
  const fetcher = vi.fn(async () => ({ topic: 'tech', headlines: [headline('Un', '2026-12-17T10:00:00.000Z')], failed: ['The Conversation', 'Média retiré'] }))

  it('prépare une édition par jour et garde l’état « lu »', async () => {
    expect(await needsRefresh(db, 'tech', '2026-12-17')).toBe(true)
    await refreshTopic(db, 'tech', fetcher, now)
    expect(await needsRefresh(db, 'tech', '2026-12-17')).toBe(false)
    expect((await db.editions.get('tech'))?.failed).toEqual(['The Conversation'])

    const [stored] = await db.headlines.toArray()
    await db.headlines.update(stored!.id, { read: true })
    await refreshTopic(db, 'tech', fetcher, now)
    expect(await db.headlines.count()).toBe(1)
    expect((await db.headlines.get(stored!.id))?.read).toBe(true)
  })

  it('efface les titres de plus d’un mois', async () => {
    await db.headlines.bulkPut([
      { ...headline('Vieux', '2026-11-09T10:00:00.000Z'), id: 'tech:vieux', topic: 'tech', day: '2026-11-09', read: false },
      { ...headline('Récent', '2026-12-15T10:00:00.000Z'), id: 'tech:recent', topic: 'tech', day: '2026-12-15', read: false },
    ])
    await purgeOld(db, '2026-12-17')
    expect((await db.headlines.toArray()).map((h) => h.title)).toEqual(['Récent'])
  })

  it('garde les jeux joués de la version 1 de la base', async () => {
    await db.plays.add({ id: '2026-12-17:wordle', gameId: 'wordle', day: '2026-12-17', openedAt: '2026-12-17T08:00:00.000Z' })
    expect(await db.plays.count()).toBe(1)
  })
})
