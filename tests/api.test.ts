import { afterEach, describe, expect, it, vi } from 'vitest'

// Liste de flux fictive : la vraie est vide tant que les médias ne sont pas validés.
vi.mock('../src/news/sources', async (original) => {
  const actual = await original<typeof import('../src/news/sources')>()
  const FEEDS = [
    { source: 'Fictif A', topic: 'tech', lang: 'fr' as const, url: 'https://a.example/rss' },
    { source: 'Fictif B', topic: 'tech', lang: 'en' as const, url: 'https://b.example/rss' },
  ]
  return { ...actual, FEEDS, feedsOf: (t: string) => FEEDS.filter((f) => f.topic === t) }
})

const { GET } = await import('../api/news')

const rss = (title: string) =>
  `<rss><channel><item><title>${title}</title><link>https://a.example/1</link><pubDate>Thu, 17 Dec 2026 08:30:00 GMT</pubDate></item></channel></rss>`

afterEach(() => vi.unstubAllGlobals())

describe('fonction serveur des news', () => {
  it('refuse un sujet inconnu', async () => {
    const response = await GET(new Request('https://daily.example/api/news?topic=inconnu'))
    expect(response.status).toBe(400)
  })

  it('ne lit que les flux de la liste, et signale ceux qui échouent', async () => {
    const fetchMock = vi.fn(async (url: string) => (url === 'https://a.example/rss' ? new Response(rss('Titre fictif')) : new Response('', { status: 503 })))
    vi.stubGlobal('fetch', fetchMock)
    const response = await GET(new Request('https://daily.example/api/news?topic=tech&url=https://evil.example'))
    const body = await response.json()
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['https://a.example/rss', 'https://b.example/rss'])
    expect(body.headlines.map((h: { title: string }) => h.title)).toEqual(['Titre fictif'])
    expect(body.failed).toEqual(['Fictif B'])
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=900')
  })
})
