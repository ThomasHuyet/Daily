import { CATALOG, type Game } from './catalog'
import { EXTRA_CATALOG } from './extras'
import { GUESS_LEVELS } from '../guess/puzzle'
import { LEVELS } from '../order/levels'

/**
 * Jeux retirés du catalogue parce qu'ils sont payants ou exigent un compte, et ce qui les remplace
 * (`null` : rien). Une liste déjà enregistrée sur l'appareil suit ce tableau à la lecture ;
 * l'historique des parties n'est pas touché.
 */
export const RETIRED: Readonly<Record<string, string | null>> = {
  // Réservé aux abonnés du New York Times.
  mini: 'mots-croises-du-jour',
  // Payant au-delà de quelques parties.
  geoguessr: 'worldguessr',
  // Compte obligatoire.
  'board-game-arena': null,
}

const KNOWN: readonly Game[] = [...CATALOG, ...EXTRA_CATALOG.free, ...EXTRA_CATALOG.multi]

/** Tous les identifiants déjà pris par l'app, jeux retirés et jeux maison compris : un jeu perso n'en reprend jamais un. */
export const RESERVED_IDS: readonly string[] = [...KNOWN.map((g) => g.id), ...Object.keys(RETIRED), ...[...LEVELS, ...GUESS_LEVELS].map((l) => l.gameId)]

/** Remplace, à la même place, les jeux retirés d'une liste enregistrée. */
export function replaceRetired(games: readonly Game[]): Game[] {
  const result: Game[] = []
  for (const game of games) {
    const next = Object.hasOwn(RETIRED, game.id) ? KNOWN.find((g) => g.id === RETIRED[game.id]) : game
    const already = next && (result.some((g) => g.id === next.id) || (next !== game && games.some((g) => g.id === next.id)))
    if (next && !already) result.push(next)
  }
  return result
}
