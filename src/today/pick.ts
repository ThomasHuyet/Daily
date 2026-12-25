import { diffDays, type Day } from '../lib/days'

const START: Day = '2026-12-01'

/**
 * Élément du jour : la date suffit à le choisir, donc tous les appareils affichent
 * le même sans se synchroniser. La liste défile dans l'ordre, puis recommence.
 */
export function pickOfDay<T>(list: readonly T[], day: Day): T | undefined {
  if (list.length === 0) return undefined
  const offset = diffDays(START, day) % list.length
  return list[(offset + list.length) % list.length]
}
