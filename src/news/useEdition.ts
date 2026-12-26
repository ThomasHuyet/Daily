import { useEffect, useState } from 'react'
import { db, type DailyDB } from '../games/db'
import type { Day } from '../lib/days'
import { loadTopicSettings } from '../settings/settings'
import { loadFeeds, loadReading } from './ownFeeds'
import { AI_TOPIC } from './sources'
import { needsRefresh, purgeOld, refreshTopic } from './store'

export type EditionStatus = 'idle' | 'loading' | 'error'

/** Lit les flux des sujets suivis, une fois par jour ou à la demande. Renvoie faux si le serveur n'a pas répondu pour l'un d'eux. */
export async function loadEdition(db: DailyDB, today: Day, force = false): Promise<boolean> {
  await purgeOld(db, today)
  const topics = []
  const { covers } = await loadReading(db)
  const feeds = await loadFeeds(db)
  const settings = await loadTopicSettings(db)
  // Le thème IA n'a pas de flux à nous : s'il est suivi, on lit ceux de tous les thèmes, et ceux que l'utilisateur y a rangés.
  const all = settings.some((t) => t.id === AI_TOPIC && t.followed)
  const read = settings.filter((t) => (all || t.followed) && (t.id === AI_TOPIC ? feeds.some((f) => f.topic === AI_TOPIC && !f.paused) : covers(t.id)))
  for (const t of read) if (force || (await needsRefresh(db, t.id, today))) topics.push(t.id)
  const results = await Promise.allSettled(topics.map((id) => refreshTopic(db, id)))
  return results.every((r) => r.status === 'fulfilled')
}

/** Prépare l'édition du jour à la première ouverture, et permet de la relire (`refresh`) ou de lire ce qui manque (`complete`). */
export function useEdition(today: Day) {
  const [status, setStatus] = useState<EditionStatus>('idle')

  async function load(force: boolean) {
    setStatus('loading')
    setStatus((await loadEdition(db, today, force)) ? 'idle' : 'error')
  }

  useEffect(() => {
    // Synchronisation avec les flux au chargement de la page, une fois par jour.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])

  return { status, refresh: () => load(true), complete: () => load(false) }
}
