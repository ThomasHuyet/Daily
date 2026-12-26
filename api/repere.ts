/**
 * Fonction serveur (Vercel) : le résumé Wikipédia d'un nom cité dans les titres, pour la fiche d'un sujet.
 *
 * Comme pour l'éphéméride, passer par notre serveur sert au cache : Wikipédia refuse les appels trop
 * rapprochés. Seul Wikipédia en français peut être appelé.
 *
 * GET /api/repere?nom=Marie%20Curie
 */
import { isName, parseReference } from '../src/news/reference.js'

const TIMEOUT_MS = 6_000
const CACHE = { 'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800' }

export async function GET(request: Request): Promise<Response> {
  const name = new URL(request.url).searchParams.get('nom') ?? ''
  if (!isName(name)) return Response.json({ error: 'Nom invalide' }, { status: 400 })

  try {
    const response = await fetch(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replaceAll(' ', '_'))}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'Daily RSS reader', Accept: 'application/json' },
    })
    // Pas de page à ce nom : c'est une vraie réponse, gardée en cache comme les autres.
    if (response.status === 404) return Response.json({ reference: null }, { headers: CACHE })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return Response.json({ reference: parseReference(await response.json(), name) }, { headers: CACHE })
  } catch {
    return Response.json({ error: 'Wikipédia ne répond pas' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
