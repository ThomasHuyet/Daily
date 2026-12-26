import type { HistoricEvent } from '../events/event'
import { diffDays, formatMonthDay, type Day } from '../lib/days'

/**
 * « Remets dans l'ordre », le jeu maison (spec V3) : les trois événements de « Ce jour-là »
 * à ranger du plus ancien au plus récent, en un essai par jour.
 *
 * Un ordre est une liste d'index dans `events` : [2, 0, 1] met le troisième événement en premier.
 */
export const ORDER_GAME = { id: 'remets-dans-l-ordre', name: 'Remets dans l’ordre' } as const
export const EVENT_COUNT = 3

const PERMUTATIONS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const

const sortedYears = (events: readonly HistoricEvent[]) => events.map((e) => e.year).sort((a, b) => a - b)

/** Pour chaque place, vrai si l'événement choisi est le bon. Deux événements de la même année s'échangent librement. */
export function checkOrder(events: readonly HistoricEvent[], order: readonly number[]): boolean[] {
  return sortedYears(events).map((year, place) => events[order[place] ?? -1]?.year === year)
}

export const scoreOf = (marks: readonly boolean[]) => marks.filter(Boolean).length

/**
 * Événements dans l'ordre de départ du jour : le même pour tout le monde, et jamais déjà le bon.
 * `null` si le jour ne permet pas de jouer (moins de trois événements, ou tous de la même année).
 */
export function mixEvents(events: readonly HistoricEvent[], day: Day): HistoricEvent[] | null {
  if (events.length !== EVENT_COUNT) return null
  const chronological = [...events].sort((a, b) => a.year - b.year)
  const wrong = PERMUTATIONS.filter((p) => checkOrder(chronological, p).includes(false))
  // Le multiplicateur évite que le mélange suive le même cycle visible d'un jour à l'autre.
  const pick = wrong[(Math.abs(diffDays('2026-12-01', day)) * 7 + Number(day.slice(5, 7))) % wrong.length]
  return pick ? pick.flatMap((i) => chronological[i] ?? []) : null
}

/** La bonne réponse, avec les événements bien placés par le joueur à la place qu'il leur a donnée. */
export function solution(events: readonly HistoricEvent[], order: readonly number[]): HistoricEvent[] {
  const marks = checkOrder(events, order)
  const placed = new Set(order.filter((_, place) => marks[place]))
  const rest = events.filter((_, i) => !placed.has(i)).sort((a, b) => a.year - b.year)
  return marks.flatMap((good, place) => (good ? events[order[place] ?? -1] : rest.shift()) ?? [])
}

/** Déplace un élément de la liste vers une autre place. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  if (item !== undefined) next.splice(to, 0, item)
  return next
}

/**
 * Cache les années écrites dans le texte : elles donneraient la réponse.
 * Un nombre à quatre chiffres suivi d'un autre groupe de chiffres ou d'une unité est une quantité, pas une année.
 */
export function hideYears({ text, year }: HistoricEvent): string {
  return text.replace(/(?<![\d.,]|\d[\s\u00a0\u202f])\d{1,4}(?![\d%]|[.,]\d|[\s\u00a0\u202f](?:\d|%|km|m\b|mètres|morts|personnes|hommes|soldats|passagers|habitants|victimes|blessés))/g, (found) => {
    const value = Number(found)
    return (value === Math.abs(year) && value > 31) || (found.length === 4 && value >= 1000 && value < 2100) ? '••••' : found
  })
}

export const yearLabel = (year: number) => (year < 0 ? `${-year} av. J.-C.` : String(year))

export function verdict(score: number): string {
  if (score === EVENT_COUNT) return 'Tout est dans l’ordre !'
  return score === 0 ? 'Raté pour aujourd’hui.' : 'Un seul est à sa place.'
}

/** Résultat à envoyer : ni les événements ni leurs dates, pour ne pas gâcher la partie de l'ami. */
export function shareText(day: Day, marks: readonly boolean[]): string {
  const signs = marks.map((good) => (good ? '✓' : '✗')).join(' ')
  return `Daily, « ${ORDER_GAME.name} » du ${formatMonthDay(day)} : ${scoreOf(marks)} sur ${EVENT_COUNT}\n${signs}`
}
