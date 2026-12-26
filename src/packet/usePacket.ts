import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../games/db'
import type { Day } from '../lib/days'
import { loadEdition } from '../news/useEdition'
import { addEvents, loadPacket, preparePacket, type Packet } from './store'

export type PacketStatus = 'loading' | 'ready' | 'error'

/** Lit les flux du jour, puis compose le paquet. `packet` peut être celui d'un jour précédent si rien n'a pu être chargé. */
export function usePacket(today: Day): { packet: Packet | null | undefined; status: PacketStatus } {
  const packet = useLiveQuery(() => loadPacket(db), [])
  const [state, setState] = useState<{ day: Day; status: PacketStatus }>({ day: today, status: 'loading' })

  useEffect(() => {
    let current = true
    async function prepare() {
      const ok = await loadEdition(db, today).catch(() => false)
      await preparePacket(db, today)
      if (current) setState({ day: today, status: ok ? 'ready' : 'error' })
      await addEvents(db, today).catch(() => undefined)
    }
    void prepare()
    return () => {
      current = false
    }
  }, [today])

  return { packet, status: state.day === today ? state.status : 'loading' }
}
