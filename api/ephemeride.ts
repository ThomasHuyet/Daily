/**
 * Fonction serveur (Vercel) : les événements d'un jour de l'année, lus dans l'API de Wikipédia en français.
 *
 * Le passage par notre serveur sert au cache : Wikipédia n'est appelée qu'environ une fois par
 * jour pour tous les utilisateurs, et refuse les appels trop rapprochés (erreur 429).
 *
 * GET /api/ephemeride?jour=12-25
 */
import { isMonthDay, parseEvents } from '../src/events/event.js'

const TIMEOUT_MS = 6_000

export async function GET(request: Request): Promise<Response> {
  const day = new URL(request.url).searchParams.get('jour') ?? ''
  if (!isMonthDay(day)) return Response.json({ error: 'Jour inconnu' }, { status: 400 })

  try {
    const response = await fetch(`https://fr.wikipedia.org/api/rest_v1/feed/onthisday/events/${day.replace('-', '/')}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'Daily RSS reader', Accept: 'application/json' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const events = parseEvents(await response.json())
    if (events.length === 0) throw new Error('Aucun événement')
    return Response.json({ events: events.slice(0, 100) }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    // Pas de cache sur une erreur : la prochaine ouverture réessaie.
    return Response.json({ error: 'Wikipédia ne répond pas' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
