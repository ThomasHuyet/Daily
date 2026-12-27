/**
 * Fonction serveur (Vercel) : lit le flux dont l'utilisateur a donné l'adresse.
 *
 * L'adresse arrive dans le corps de la demande, pas dans l'URL : elle n'apparaît pas dans le
 * journal des adresses de l'hébergeur. Rien n'est gardé ici, ni l'adresse ni les articles.
 * Les protections contre un usage détourné sont dans src/news/public-fetch.ts.
 *
 * Réservé aux personnes qui ont le code d'invitation (variable CODE_INVITATION des réglages Vercel).
 *
 * POST /api/flux  { "url": "https://…", "code": "…" }
 */
import { z } from 'zod'
import type { FeedError, FeedResponse } from '../src/news/headline.js'
import { isInvited } from '../src/news/invite.js'
import { describeFeed, parseFeed, shorten } from '../src/news/parse.js'
import { ReadError, readPublic } from '../src/news/public-fetch.js'
import { rateLimiter } from '../src/news/rate-limit.js'

const bodySchema = z.object({ url: z.string().min(1).max(2_000), code: z.string().max(200) })

/** Dix flux au plus par personne : 60 lectures en dix minutes laissent de la marge à un usage normal. */
const allowed = rateLimiter(60, 10 * 60_000)
/** Bien moins de marge pour un mauvais code, pour qu'on ne puisse pas le deviner par essais. */
const mayRetryCode = rateLimiter(10, 10 * 60_000)

/**
 * Introduction plus courte que pour les médias vérifiés, et pas de phrases à retenir : certains flux
 * donnent l'article entier. Longueur prudente conseillée par Harvey, pas un seuil légal.
 */
const MAX_SUMMARY = 200
const MAX_HEADLINES = 100

const STATUS: Record<FeedError, number> = { adresse: 400, introuvable: 404, refus: 502, 'trop-lourd': 502, page: 422, 'trop-d-appels': 429, code: 403 }

const reply = (body: FeedResponse | { error: FeedError }, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const fail = (error: FeedError) => reply({ error }, STATUS[error])

export async function POST(request: Request): Promise<Response> {
  // Réservé à l'app : le navigateur dit de quel site vient la demande.
  const site = request.headers.get('sec-fetch-site')
  if (site !== null && site !== 'same-origin') return fail('adresse')
  // Vercel écrit lui-même cet en-tête : un visiteur ne peut pas le falsifier.
  const visitor = request.headers.get('x-real-ip') ?? 'inconnu'
  if (!allowed(visitor)) return fail('trop-d-appels')

  const body = bodySchema.safeParse(await request.json().catch(() => undefined))
  if (!body.success) return fail('adresse')
  if (!isInvited(body.data.code, process.env.CODE_INVITATION)) return fail(mayRetryCode(visitor) ? 'code' : 'trop-d-appels')

  try {
    const xml = await readPublic(body.data.url.trim())
    const feed = describeFeed(xml)
    if (!feed) return fail('page')
    const headlines = parseFeed(xml, { source: feed.name || 'Flux', lang: feed.lang, topic: '', url: '' })
      .slice(0, MAX_HEADLINES)
      .map((h) => ({ ...h, summary: shorten(h.summary, MAX_SUMMARY), points: undefined }))
    return reply({ name: feed.name, headlines })
  } catch (error) {
    return fail(error instanceof ReadError ? error.reason : 'page')
  }
}
