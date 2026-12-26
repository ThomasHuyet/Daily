import { pickEvents, type HistoricEvent } from '../events/event'
import type { Play } from '../games/db'
import { diffDays, type Day } from '../lib/days'

export const ORDER_GAME = { id: 'remets-dans-l-ordre', name: 'Remets dans l’ordre' } as const

/**
 * Les trois niveaux. Chacun a son identifiant de partie, donc son essai du jour et son score.
 * « Facile » garde celui du jeu d'avant les niveaux : les parties déjà jouées restent les siennes.
 */
export const LEVELS = [
  { id: 'facile', name: 'Facile', gameId: ORDER_GAME.id, count: 3, intro: (date: string) => `Trois événements d’un ${date}, ceux de la carte « Ce jour-là »` },
  { id: 'moyen', name: 'Moyen', gameId: `${ORDER_GAME.id}-moyen`, count: 4, intro: (date: string) => `Quatre autres événements d’un ${date}, d’époques éloignées` },
  { id: 'difficile', name: 'Difficile', gameId: `${ORDER_GAME.id}-difficile`, count: 5, intro: (date: string) => `Cinq autres événements d’un ${date}, d’époques proches` },
] as const
export type Level = (typeof LEVELS)[number]
export type LevelId = Level['id']

export const levelOf = (gameId: string): Level | undefined => LEVELS.find((l) => l.gameId === gameId)

/** Les parties du jeu, tous niveaux confondus, rangées sous son seul identifiant : un niveau suffit pour la série. */
export const orderPlays = (plays: readonly Play[]): Play[] => plays.flatMap((p) => (levelOf(p.gameId) ? [{ ...p, gameId: ORDER_GAME.id }] : []))

/** Au-delà, quatre ou cinq textes ne tiennent plus sur un téléphone. */
export const MAX_TEXT = 200
/** Écarts visés au niveau moyen, du meilleur au pire : le plus grand possible ce jour-là est retenu. */
const FAR_GAPS = [60, 50, 40, 30, 20]
/** Niveau difficile : au moins deux ans entre deux événements, au plus cinquante entre le premier et le dernier. */
const CLOSE_GAP = 2
const CLOSE_SPAN = 50

/** `count` événements séparés d'au moins `gap` années, aux textes les plus courts possibles, dans l'ordre. */
export function spaced(events: readonly HistoricEvent[], count: number, gap: number): HistoricEvent[] | null {
  const sorted = [...events].sort((a, b) => a.year - b.year)
  const length = (list: readonly HistoricEvent[]) => list.reduce((sum, e) => sum + e.text.length, 0)
  // best[i] : meilleure suite de la longueur en cours qui finit par l'événement i.
  let best: (HistoricEvent[] | null)[] = sorted.map((e) => [e])
  const shortest = (lists: readonly (HistoricEvent[] | null)[]) =>
    lists.reduce((a, b) => (!a || (b && length(b) < length(a)) ? b : a), null)
  for (let size = 2; size <= count; size++) {
    best = sorted.map((e) => {
      const before = shortest(best.filter((list) => list && e.year - (list.at(-1)?.year ?? e.year) >= gap))
      return before && [...before, e]
    })
  }
  return shortest(best)
}

/** Niveau moyen : quatre événements d'époques aussi éloignées que le jour le permet. */
function farEvents(events: readonly HistoricEvent[]): HistoricEvent[] | null {
  for (const gap of FAR_GAPS) {
    const found = spaced(events, 4, gap)
    if (found) return found
  }
  return null
}

/** `count` événements d'une même période de cinquante ans, qui change d'un jour à l'autre (niveau difficile, et deuxième jeu). */
export function closeEvents(events: readonly HistoricEvent[], count: number, day: Day): HistoricEvent[] | null {
  const starts = [...new Set(events.map((e) => e.year))].sort((a, b) => a - b)
  const groups = starts.flatMap((start) => {
    const found = spaced(events.filter((e) => e.year >= start && e.year <= start + CLOSE_SPAN), count, CLOSE_GAP)
    return found ? [found] : []
  })
  return groups[Math.abs(diffDays('2026-12-01', day)) * 13 % groups.length] ?? null
}

/**
 * Événements des niveaux moyen et difficile, sans ceux de la carte ni doublon entre les deux.
 * `null` : pas assez d'événements ce jour-là, le niveau n'est pas proposé.
 */
export function levelEvents(events: readonly HistoricEvent[], day: Day): Record<Exclude<LevelId, 'facile'>, HistoricEvent[] | null> {
  const card = pickEvents(events)
  const others = events.filter((e) => !card.includes(e) && e.text.length <= MAX_TEXT)
  const moyen = farEvents(others)
  return { moyen, difficile: closeEvents(others.filter((e) => !moyen?.includes(e)), 5, day) }
}
