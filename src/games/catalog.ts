/**
 * Jeux proposés par défaut (spec V1). Chaque jeu s'ouvre sur son site officiel :
 * Daily ne reproduit aucun jeu, il garde seulement le lien et l'historique.
 */
export interface Game {
  id: string
  name: string
  /** Ce à quoi on joue, en quelques mots. */
  kind: string
  url: string
}

export const DEFAULT_GAMES: readonly Game[] = [
  { id: 'wordle', name: 'Wordle', kind: 'Mot du jour', url: 'https://www.nytimes.com/games/wordle/index.html' },
  { id: 'perceptle', name: 'Perceptle', kind: 'Tests de perception', url: 'https://perceptle.com/' },
  { id: 'dailygeo', name: 'DailyGeo', kind: 'Géographie', url: 'https://dailygeo.live/fr/' },
  { id: 'krillion', name: 'Krillion', kind: 'Quiz, réponses rares', url: 'https://krillion.io/' },
  { id: 'flagle', name: 'Flagle', kind: 'Drapeaux', url: 'https://www.flagle.io/' },
]
