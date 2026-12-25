import { addDays, diffDays, type Day } from '../lib/days'
import type { DayList, Play } from './db'

export interface Streaks {
  /** Jours d'affilée jusqu'à aujourd'hui. Pas encore joué aujourd'hui : la série d'hier reste en cours. */
  current: number
  best: number
}

/** Séries de jours consécutifs à partir d'une liste de jours joués (dans n'importe quel ordre). */
export function streaks(days: Iterable<Day>, today: Day): Streaks {
  const sorted = [...new Set(days)].filter((d) => d <= today).sort()
  let best = 0
  let run = 0
  let previous: Day | undefined
  for (const day of sorted) {
    run = previous !== undefined && diffDays(previous, day) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    previous = day
  }
  const last = sorted.at(-1)
  const current = last !== undefined && diffDays(last, today) <= 1 ? run : 0
  return { current, best }
}

export interface GameStats {
  daysPlayed: number
  streaks: Streaks
  /** Seulement pour un jeu dont le score est lu (voir games/result.ts). */
  scores?: {
    count: number
    /** Moyenne des essais sur les parties gagnées ; `null` si aucune. */
    average: number | null
    /** Nombre de parties par essais (index 0 = 1 essai). Vide pour un jeu sans limite d'essais. */
    distribution: number[]
    lost: number
    /** Essais autorisés ; `null` pour un jeu sans limite (Cémantix, Contexto). */
    max: number | null
  }
}

export function gameStats(plays: readonly Play[], gameId: string, today: Day): GameStats {
  const mine = plays.filter((p) => p.gameId === gameId)
  const scored = mine.flatMap((p) => (p.score ? [p.score] : []))
  const stats: GameStats = { daysPlayed: new Set(mine.map((p) => p.day)).size, streaks: streaks(mine.map((p) => p.day), today) }
  if (scored.length > 0) {
    const max = scored.at(-1)?.max ?? null
    const distribution: number[] = Array.from({ length: max ?? 0 }, () => 0)
    let lost = 0
    let total = 0
    for (const score of scored) {
      if (score.attempts === null) lost++
      else {
        if (max !== null && score.attempts <= max) distribution[score.attempts - 1] = (distribution[score.attempts - 1] ?? 0) + 1
        total += score.attempts
      }
    }
    const won = scored.length - lost
    stats.scores = { count: scored.length, average: won > 0 ? total / won : null, distribution, lost, max }
  }
  return stats
}

/** Vrai si tous les jeux de la liste ont été ouverts. Une liste vide ne boucle jamais un jour. */
export function isDayComplete(gameIds: readonly string[], played: ReadonlySet<string>): boolean {
  return gameIds.length > 0 && gameIds.every((id) => played.has(id))
}

/** Jours bouclés : tous les jeux de la liste de ce jour-là ont été ouverts. */
export function completeDays(plays: readonly Play[], dayLists: readonly DayList[]): Set<Day> {
  const byDay = new Map<Day, Set<string>>()
  for (const play of plays) {
    const set = byDay.get(play.day) ?? new Set()
    set.add(play.gameId)
    byDay.set(play.day, set)
  }
  return new Set(dayLists.filter(({ day, gameIds }) => isDayComplete(gameIds, byDay.get(day) ?? new Set())).map(({ day }) => day))
}

/** Les jours du mois de `day`, du 1er au dernier. */
export function monthDays(day: Day): Day[] {
  const first = `${day.slice(0, 8)}01`
  const days: Day[] = []
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) days.push(d)
  return days
}
