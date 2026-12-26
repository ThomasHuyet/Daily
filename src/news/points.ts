/** Phrases « L'essentiel » d'un article, écrites par le média : une ou deux s'affichent au recto de la carte. */
export const MAX_POINTS = 3
export const MAX_POINT_LENGTH = 300

/** Débuts des mots de cinq lettres et plus : « incendie » et « incendies » comptent comme le même mot. */
const wordsOf = (value: string) => new Set((value.toLowerCase().match(/[\p{L}\d]{5,}/gu) ?? []).map((w) => w.slice(0, 6)))

/** Vrai si au moins la moitié des mots de la phrase sont déjà dans le titre ou l'introduction. */
function repeats(point: string, known: ReadonlySet<string>): boolean {
  const words = [...wordsOf(point)]
  return words.length === 0 || words.filter((w) => known.has(w)).length / words.length >= 0.5
}

/** « Pourtant, … », « Elle évolue… », « L'ampleur de ce phénomène… » : la phrase renvoie à celle d'avant. */
const LINKED_START = /^(?:mais|or|pourtant,|cependant|toutefois|ainsi|cela|ceux|celles?|ils|elles?|comment l’|à cela|il (?:faut|s’agit) (?:également|aussi))(?![\p{L}])/iu
const LINKED_WORD = /(?<!\p{L})(?:ce|cet|cette|ces) (?!derni|jour|que |qu’|qui |sont |n’est|année|semaine|mois)\p{L}/iu
const dependsOnPrevious = (point: string) => LINKED_START.test(point) || LINKED_WORD.test(point.slice(0, 60))

/**
 * Garde les phrases entières qui apprennent quelque chose de plus que le titre et l'introduction. Jamais de phrase
 * coupée, ni de phrase qui renvoie à une phrase écartée : elle ne se comprendrait pas seule.
 */
export function usefulPoints(points: readonly string[], title: string, summary: string): string[] {
  const known = wordsOf(`${title} ${summary}`)
  const kept: string[] = []
  let previousKept = false
  for (const point of points) {
    previousKept = point !== '' && point.length <= MAX_POINT_LENGTH && !repeats(point, known) && (previousKept || !dependsOnPrevious(point))
    if (previousKept) kept.push(point)
  }
  return kept.slice(0, MAX_POINTS)
}
