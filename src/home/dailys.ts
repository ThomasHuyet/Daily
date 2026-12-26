import type { Game } from '../games/catalog'
import type { Play } from '../games/db'
import type { Day } from '../lib/days'

export interface Dailys {
  gamesDone: number
  gamesTotal: number
  /** Jeux du jour pas encore ouverts, dans l'ordre de la liste : ce qu'ouvre le bouton. */
  remaining: Game[]
  /** Part des jeux faits, de 0 à 1. Les news n'y comptent pas. */
  ratio: number
}

/** État du bloc « Tes jeux du jour » de la page Aujourd'hui. La journée est bouclée quand il ne reste aucun jeu. */
export function dailys(games: readonly Game[], plays: readonly Play[], today: Day): Dailys {
  const played = new Set(plays.filter((p) => p.day === today).map((p) => p.gameId))
  const remaining = games.filter((g) => !played.has(g.id))
  const gamesDone = games.length - remaining.length
  return { gamesDone, gamesTotal: games.length, remaining, ratio: games.length === 0 ? 0 : gamesDone / games.length }
}

/** Texte du bouton, selon ce qu'il reste à ouvrir. */
export function openLabel(remaining: number, total: number): string {
  if (remaining === total) return total === 1 ? 'Ouvrir le jeu' : `Ouvrir les ${total} jeux`
  return remaining === 1 ? 'Ouvrir le dernier jeu' : `Ouvrir les ${remaining} jeux restants`
}

type OpenTab = (url: string, target: string) => { opener: unknown } | null

/**
 * Ouvre chaque jeu dans son onglet et renvoie ceux qui se sont vraiment ouverts.
 *
 * Sans autorisation des pop-ups, un navigateur n'accepte qu'un onglet par appui et
 * répond `null` pour les autres. L'option `noopener` répondrait toujours `null` : on
 * coupe donc nous-mêmes le lien de retour, pour que le site du jeu ne contrôle pas l'onglet de Daily.
 */
export function openGames(games: readonly Game[], open: OpenTab = (url, target) => window.open(url, target)): Game[] {
  return games.filter((game) => {
    const tab = open(game.url, '_blank')
    if (!tab) return false
    tab.opener = null
    return true
  })
}
