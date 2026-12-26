/**
 * Fonction serveur (Vercel) : projets open source récents, lus dans l'API officielle de GitHub.
 *
 * L'API se lit sans clé, mais limite le nombre d'appels : notre cache d'une journée évite de la
 * solliciter à chaque utilisateur. L'app n'en montre qu'un par semaine.
 *
 * GET /api/projet
 */
import { parseProjects, searchUrl } from '../src/projects/project.js'

const TIMEOUT_MS = 6_000

export async function GET(): Promise<Response> {
  try {
    const response = await fetch(searchUrl(), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'Daily RSS reader', Accept: 'application/vnd.github+json' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const projects = parseProjects(await response.json())
    if (projects.length === 0) throw new Error('Aucun projet')
    return Response.json({ projects }, { headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' } })
  } catch {
    // Pas de cache sur une erreur : la prochaine ouverture réessaie.
    return Response.json({ error: 'GitHub ne répond pas' }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
