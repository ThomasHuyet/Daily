import { useEffect, useState } from 'react'
import { dayOf, type Day } from './days'

/**
 * Jour local de l'appareil, mis à jour au passage de minuit et quand on revient
 * sur l'app (un onglet resté ouvert la nuit affiche bien le nouveau jour).
 */
export function useToday(): Day {
  const [today, setToday] = useState(dayOf)
  useEffect(() => {
    const refresh = () => setToday(dayOf())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
