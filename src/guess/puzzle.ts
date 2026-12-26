import { pickEvents, type HistoricEvent } from '../events/event'
import type { Play } from '../games/db'
import { addDays, diffDays, formatMonthDay, type Day } from '../lib/days'
import { closeEvents, MAX_TEXT } from '../order/levels'
import { yearLabel } from '../order/puzzle'

/**
 * « Que s'est-il passé ? », deuxième jeu maison (ajout à la spec V3) : une date complète, quatre événements
 * arrivés ce jour de l'année, un seul de la bonne année. Un essai par jour et par niveau.
 */
export const GUESS_GAME = { id: 'que-s-est-il-passe', name: 'Que s’est-il passé ?' } as const

export const GUESS_LEVELS = [
  { id: 'facile', name: 'Facile', gameId: GUESS_GAME.id, intro: 'Une date de la carte « Ce jour-là » d’hier.' },
  { id: 'moyen', name: 'Moyen', gameId: `${GUESS_GAME.id}-moyen`, intro: 'Une date au hasard dans l’année, et quatre événements d’époques proches.' },
] as const
export type GuessLevel = (typeof GUESS_LEVELS)[number]
export type GuessLevelId = GuessLevel['id']

export const CHOICES = 4

/** Les parties du jeu, tous niveaux confondus, rangées sous son seul identifiant : un niveau suffit pour la série. */
export const guessPlays = (plays: readonly Play[]): Play[] =>
  plays.flatMap((p) => (GUESS_LEVELS.some((l) => l.gameId === p.gameId) ? [{ ...p, gameId: GUESS_GAME.id }] : []))

export interface Question {
  choices: HistoricEvent[]
  /** Place de la bonne réponse dans `choices`. */
  good: number
}

const dayNumber = (day: Day) => Math.abs(diffDays('2026-12-01', day))
const at = <T>(list: readonly T[], n: number): T | undefined => list[n % list.length]

/** Rangés par ordre alphabétique : la même liste pour tous, qui n'indique rien sur la réponse. */
function question(good: HistoricEvent | undefined, wrong: readonly HistoricEvent[]): Question | null {
  if (!good || wrong.length !== CHOICES - 1) return null
  const choices = [good, ...wrong].sort((a, b) => a.text.localeCompare(b.text, 'fr'))
  return { choices, good: choices.indexOf(good) }
}

/** Facile : les trois événements de la carte d'hier, plus un autre du même jour. */
export function easyQuestion(events: readonly HistoricEvent[], day: Day): Question | null {
  const card = pickEvents(events)
  const good = at(card, dayNumber(day))
  // D'une autre année que la bonne réponse, sinon deux réponses seraient justes.
  const wrong = card.filter((e) => e !== good && e.year !== good?.year)
  const others = events.filter((e) => !card.includes(e) && e.text.length <= MAX_TEXT && e.year !== good?.year)
  const start = others.length > 0 ? dayNumber(day) % others.length : 0
  return question(good, [...wrong, ...others.slice(start), ...others.slice(0, start)].slice(0, CHOICES - 1))
}

/** Plus tôt, départager quatre événements à quelques années près tient du hasard. */
const OLDEST = 1789

/** Moyen : quatre événements d'une même période de cinquante ans. */
export function mediumQuestion(events: readonly HistoricEvent[], day: Day): Question | null {
  const group = closeEvents(events.filter((e) => e.year >= OLDEST && e.text.length <= MAX_TEXT), CHOICES, day) ?? []
  const good = at(group, dayNumber(day))
  return question(good, group.filter((e) => e !== good))
}

/**
 * Jours de l'année où chercher la question, par ordre de préférence. Moyen : un jour tiré au sort, le même pour
 * tous, puis deux de secours. Jamais le jour même ni la veille, dont les dates viennent d'être montrées.
 */
export function questionDays(level: GuessLevel, day: Day): string[] {
  const yesterday = addDays(day, -1).slice(5)
  if (level.id === 'facile') return [yesterday]
  // 97 et 366 n'ont pas de diviseur commun : le tirage passe par tous les jours de l'année avant de se répéter.
  return [0, 100, 200, 300]
    .map((extra) => addDays('2024-01-01', (dayNumber(day) * 97 + 45 + extra) % 366).slice(5))
    .filter((d) => d !== yesterday && d !== day.slice(5))
    .slice(0, 3)
}

/** « 21 novembre 1990 », à partir de « 11-21 ». */
export const fullDate = (monthDay: string, year: number) => `${formatMonthDay(`2024-${monthDay}`)} ${yearLabel(year)}`

/** Résultat à envoyer : ni la date ni l'événement, pour ne pas gâcher la partie de l'ami. */
export const shareText = (day: Day, level: GuessLevel, found: boolean) =>
  `Picore, « ${GUESS_GAME.name} » du ${formatMonthDay(day)}\n${level.name} : ${found ? 'trouvé ✓' : 'raté ✗'}`
