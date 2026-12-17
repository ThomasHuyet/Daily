import { useEffect, useState } from 'react'
import { db } from '../games/db'
import type { Day } from '../lib/days'
import { loadTopicSettings } from '../settings/settings'
import { needsRefresh, purgeOld, refreshTopic } from './store'

export type EditionStatus = 'idle' | 'loading' | 'error'

/** Prépare l'édition du jour à la première ouverture, et permet de la relire à la demande. */
export function useEdition(today: Day) {
  const [status, setStatus] = useState<EditionStatus>('idle')

  async function load(force: boolean) {
    setStatus('loading')
    await purgeOld(db, today)
    const topics = []
    const followed = (await loadTopicSettings(db)).filter((t) => t.followed)
    for (const t of followed) if (force || (await needsRefresh(db, t.id, today))) topics.push(t.id)
    const results = await Promise.allSettled(topics.map((id) => refreshTopic(db, id)))
    setStatus(results.some((r) => r.status === 'rejected') ? 'error' : 'idle')
  }

  useEffect(() => {
    // Synchronisation avec les flux au chargement de la page, une fois par jour.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today])

  return { status, refresh: () => load(true) }
}
