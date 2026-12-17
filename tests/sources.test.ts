import { describe, expect, it } from 'vitest'
import { FEEDS, TOPICS, feedsOf } from '../src/news/sources'

// Seuls les médias dont les conditions ont été vérifiées (fiche Daily du vault).
const VERIFIED_HOSTS = ['www.franceinfo.fr', 'www.lemonde.fr', 'feeds.bbci.co.uk', 'www.theguardian.com']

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

  it("n'a pas de flux en double", () => {
    expect(new Set(FEEDS.map((f) => f.url)).size).toBe(FEEDS.length)
  })
})
