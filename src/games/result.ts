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
 * `attempts` : essais (ou coups) utilisés ; `null` si la partie est perdue.
 * `max` : essais autorisés ; `null` pour un jeu sans limite (Cémantix, Contexto).
 */
export interface Score {
  attempts: number | null
  max: number | null
}

/** « 3/6 » ; « X/6 » ou « -/6 » = perdu. */
function outOfSix(pattern: RegExp) {
  return (text: string): Score | undefined => {
    const value = pattern.exec(text)?.[1]?.toUpperCase()
    if (!value) return undefined
    return { attempts: value === 'X' || value === '-' ? null : Number(value), max: 6 }
  }
}

/** Nombre de coups d'un jeu sans limite. */
function count(pattern: RegExp) {
  return (text: string): Score | undefined => {
    const value = Number(pattern.exec(text)?.[1])
    return Number.isInteger(value) && value > 0 && value <= 10_000 ? { attempts: value, max: null } : undefined
  }
}

const SQUARE = /[\u{1F7E8}\u{1F7E9}\u{1F7E6}\u{1F7EA}]/gu

/** Connections : une ligne de 4 carrés par essai ; gagné si 4 lignes sont d'une seule couleur. 7 essais au plus. */
function connections(text: string): Score | undefined {
  if (!/connections/i.test(text)) return undefined
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.match(SQUARE) ?? [])
    .filter((squares) => squares.length === 4)
  if (rows.length === 0) return undefined
  const solved = rows.filter((squares) => new Set(squares).size === 1).length
  return { attempts: solved === 4 ? rows.length : null, max: 7 }
}

/**
 * Formats reconnus. Un jeu absent d'ici, ou un format qui a changé, garde son
 * résultat en texte, sans score et sans erreur.
 */
const parsers: Record<string, (text: string) => Score | undefined> = {
  // « Wordle 1 642 3/6 » ; un « * » final = mode difficile.
  wordle: outOfSix(/Wordle\s+[\d\s.,]+?\s([1-6X])\/6\*?/i),
  // « #SUTOM #1234 4/6 »
  sutom: outOfSix(/SUTOM\s+#?\d+\s+([1-6X-])\/6/i),
  // « #Worldle #1234 (17.12.2026) 3/6 (100%) »
  worldle: outOfSix(/Worldle\s+#?\d+[^\n]*?\s([1-6X])\/6/i),
  // « #Flagle #1234 (17.12.2026) 2/6 »
  flagle: outOfSix(/Flagle\s+#?\d+[^\n]*?\s([1-6X])\/6/i),
  // « J'ai trouvé #cemantix n°1234 en 57 coups ! »
  cemantix: count(/c[ée]mantix[\s\S]*?(\d+)\s*coups?/i),
  // « I played contexto.me #123 and got it in 25 guesses. » (ou « essais »)
  contexto: count(/contexto[\s\S]*?(\d+)\s*(?:guesses|essais|tentatives)/i),
  connections,
}

export function parseScore(gameId: string, text: string): Score | undefined {
  return parsers[gameId]?.(text)
}
