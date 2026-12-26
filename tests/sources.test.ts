import { describe, expect, it } from 'vitest'
import { DEFAULT_SOURCES, FEEDS, isCovered, MEDIAS, SUBSCRIBER_ONLY, TOPICS, feedsOf } from '../src/news/sources'

// Seuls les médias dont les conditions ont été vérifiées (fiche Daily du vault).
const VERIFIED_HOSTS = ['www.franceinfo.fr', 'www.lemonde.fr', 'feeds.bbci.co.uk', 'www.theguardian.com', 'theconversation.com', 'basta.media', 'fr.globalvoices.org']

describe('sources des news', () => {
  it('ne lit que des flux https de médias vérifiés', () => {
    for (const feed of FEEDS) {
      const url = new URL(feed.url)
      expect(url.protocol).toBe('https:')
      expect(VERIFIED_HOSTS).toContain(url.hostname)
    }
  })

  it('donne au moins un flux à chaque sujet, et seulement à des sujets connus', () => {
    for (const topic of TOPICS) expect(feedsOf(topic.id).length).toBeGreaterThan(0)
    const ids = TOPICS.map((t) => t.id)
    for (const feed of FEEDS) expect(ids).toContain(feed.topic)
  })

  it('décrit chaque média, et n’active d’office que ceux qui acceptent une app gratuite', () => {
    const names = MEDIAS.map((m) => m.name)
    for (const feed of FEEDS) expect(names).toContain(feed.source)
    for (const m of MEDIAS) expect(DEFAULT_SOURCES.includes(m.name)).toBe(m.use !== 'personnel')
    expect([...SUBSCRIBER_ONLY]).toEqual(['Le Monde'])
  })

  it('sait quels thèmes les sources choisies alimentent', () => {
    expect(isCovered('ecologie', DEFAULT_SOURCES)).toBe(true)
    expect(isCovered('sport', DEFAULT_SOURCES)).toBe(false)
  })

  it("n'a pas de flux en double", () => {
    expect(new Set(FEEDS.map((f) => f.url)).size).toBe(FEEDS.length)
  })
})
