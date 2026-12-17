/**
 * Fonction serveur (Vercel) : lit les flux RSS d'un sujet et renvoie les titres à l'app.
 *
 * Le navigateur ne peut pas lire directement les flux d'autres sites (règle CORS),
 * d'où ce petit relais. Il ne lit que les flux de src/news/sources.ts : on ne peut
 * pas lui faire charger une autre adresse.
 *
 * GET /api/news?topic=tech
 */
import type { Headline, NewsResponse } from '../src/news/headline.js'
import { parseFeed } from '../src/news/parse.js'
import { feedsOf, TOPICS, type Feed } from '../src/news/sources.js'

const TIMEOUT_MS = 6_000
const MAX_BYTES = 3_000_000

async function readFeed(feed: Feed): Promise<Headline[]> {
  const response = await fetch(feed.url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': 'Daily RSS reader', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
    redirect: 'follow',
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const length = Number(response.headers.get('content-length') ?? 0)
  if (length > MAX_BYTES) throw new Error('Flux trop lourd')
  const xml = await response.text()
  if (xml.length > MAX_BYTES) throw new Error('Flux trop lourd')
  return parseFeed(xml, feed)
}

export async function GET(request: Request): Promise<Response> {
  const topic = new URL(request.url).searchParams.get('topic') ?? ''
  if (!TOPICS.some((t) => t.id === topic)) {
    return Response.json({ error: 'Sujet inconnu' }, { status: 400 })
  }

  const feeds = feedsOf(topic)
  const results = await Promise.allSettled(feeds.map(readFeed))
  const body: NewsResponse = {
    topic,
    headlines: results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).slice(0, 500),
    failed: feeds.filter((_, i) => results[i]?.status === 'rejected').map((f) => f.source),
  }
  return Response.json(body, {
    headers: {
      // Mis en cache 15 min sur le réseau de Vercel : les médias ne sont pas sollicités à chaque ouverture.
      'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=3600',
    },
  })
}
