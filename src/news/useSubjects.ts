import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, type DailyDB } from '../games/db'
import { loadInterests, loadTopicSettings, matchesKeywords } from '../settings/settings'
import { referenceResponseSchema, type Reference } from './reference'
import { headlinesSince, KEEP_DAYS } from './store'
import { groupSubjects, isAbout, nameToExplain, type Subject } from './subjects'

/** Sujets des `days` derniers jours, dans les thèmes suivis et avec leurs mots-clés. */
export async function loadSubjects(db: DailyDB, days: number, now = new Date()): Promise<Subject[]> {
  const topics = new Map((await loadTopicSettings(db)).filter((t) => t.followed).map((t) => [t.id, t.keywords]))
  const headlines = (await headlinesSince(db, days, now)).filter((h) => {
    const keywords = topics.get(h.topic)
    return keywords && matchesKeywords(`${h.title} ${h.summary}`, keywords)
  })
  return groupSubjects(headlines)
}

export const useSubjects = (days: number) => useLiveQuery(() => loadSubjects(db, days), [days])

/** Sujets du mois qui contiennent un de « Mes intérêts », tous thèmes confondus. */
export async function loadInterestSubjects(db: DailyDB, now = new Date()): Promise<Subject[]> {
  const interests = await loadInterests(db)
  if (interests.length === 0) return []
  const headlines = await headlinesSince(db, KEEP_DAYS, now)
  return groupSubjects(headlines.filter((h) => matchesKeywords(`${h.title} ${h.summary}`, interests)))
}

export const useInterestSubjects = () => useLiveQuery(() => loadInterestSubjects(db), [])

/** Repères déjà demandés pendant cette visite. */
const known = new Map<string, Reference | null>()

/** Repère Wikipédia d'un sujet, s'il en a un. Hors ligne ou en cas d'échec, la fiche s'en passe. */
export function useReference(subject: Subject): Reference | null {
  const name = nameToExplain(subject.articles)
  const [, setLoaded] = useState(0)
  useEffect(() => {
    if (!name || known.has(name)) return
    let current = true
    fetch(`/api/repere?nom=${encodeURIComponent(name)}`)
      .then(async (response) => {
        if (!response.ok) return
        known.set(name, referenceResponseSchema.parse(await response.json()).reference)
        if (current) setLoaded((n) => n + 1)
      })
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [name])
  const reference = name ? known.get(name) : null
  return name && reference && isAbout(subject, name, reference.text) ? reference : null
}
