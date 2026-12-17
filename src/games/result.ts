import { z } from 'zod'

/** Longueur maximale d'un résultat collé : un texte de partage fait quelques lignes. */
export const MAX_RESULT_LENGTH = 1000

/** Texte collé depuis le bouton Partager d'un jeu : non vide, nettoyé, borné. */
export const pastedResultSchema = z
  .string()
  .trim()
  .min(1, 'Colle le texte du bouton Partager du jeu.')
  .max(MAX_RESULT_LENGTH, `Le texte dépasse ${MAX_RESULT_LENGTH} caractères.`)

/**
 * Score tiré d'un résultat collé, quand le format du jeu est reconnu.
 * `attempts` : essais utilisés ; `null` si la partie est perdue (« X/6 »).
 */
export interface Score {
  attempts: number | null
  max: number
}

/** Formats reconnus. Un jeu absent d'ici garde son résultat en texte, sans score. */
const parsers: Record<string, (text: string) => Score | undefined> = {
  // « Wordle 1 642 3/6 » ; « X/6 » = perdu ; un « * » final = mode difficile.
  wordle: (text) => {
    const match = /Wordle\s+[\d\s.,]+?\s([1-6X])\/6\*?/i.exec(text)
    if (!match?.[1]) return undefined
    return { attempts: match[1].toUpperCase() === 'X' ? null : Number(match[1]), max: 6 }
  },
}

export function parseScore(gameId: string, text: string): Score | undefined {
  return parsers[gameId]?.(text)
}
