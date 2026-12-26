import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { z } from 'zod'
import { db as appDb, type DailyDB } from '../games/db'
import { mondayOf, type Day } from '../lib/days'
import { projectSchema, projectsResponseSchema, type Project } from './project'

const KEY = 'project'
/** Projets déjà montrés, pour ne pas les resservir (un projet reste « nouveau » un mois). */
const MAX_SEEN = 20
const weekSchema = z.object({ week: z.string(), project: projectSchema, seen: z.array(z.string()).max(MAX_SEEN) })

export type ProjectsFetcher = () => Promise<Project[]>

export const fetchProjects: ProjectsFetcher = async () => {
  const response = await fetch('/api/projet')
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return projectsResponseSchema.parse(await response.json()).projects
}

const load = async (db: DailyDB) => {
  const parsed = weekSchema.safeParse((await db.settings.get(KEY))?.value)
  return parsed.success ? parsed.data : null
}

/** Projet choisi pour la semaine de ce jour-là, s'il l'a déjà été. */
export async function loadProject(db: DailyDB, today: Day): Promise<Project | null> {
  const saved = await load(db)
  return saved?.week === mondayOf(today) ? saved.project : null
}

/** Choisit le projet de la semaine : le plus aimé de ceux qui n'ont pas encore été montrés. Il ne change plus jusqu'au lundi. */
export async function prepareProject(db: DailyDB, today: Day, fetcher: ProjectsFetcher = fetchProjects): Promise<void> {
  const saved = await load(db)
  const week = mondayOf(today)
  if (saved?.week === week) return
  const seen = saved?.seen ?? []
  const project = (await fetcher()).find((p) => !seen.includes(p.name))
  if (project) await db.settings.put({ key: KEY, value: { week, project, seen: [project.name, ...seen].slice(0, MAX_SEEN) } })
}

/** Projet de la semaine. En cas d'échec, la carte manque et la prochaine ouverture réessaie. */
export function useProject(today: Day): Project | null {
  useEffect(() => {
    prepareProject(appDb, today).catch(() => undefined)
  }, [today])
  return useLiveQuery(() => loadProject(appDb, today), [today]) ?? null
}
