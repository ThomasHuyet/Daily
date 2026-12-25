import type { Game } from './catalog'

/**
 * Jeux sans rendez-vous quotidien (spec « jeux à volonté ») : ceux qu'on lance quand on veut, et ceux
 * qui se jouent à plusieurs. Même principe que les jeux du jour : un lien vers le site du jeu.
 *
 * Ces listes vivent à part de la liste des jeux du jour : la jauge, les séries et le calendrier ne les
 * lisent jamais, et ouvrir un de ces jeux n'enregistre rien.
 */
export const EXTRA_CATEGORIES = ['free', 'multi'] as const
export type ExtraCategory = (typeof EXTRA_CATEGORIES)[number]

/** Pages des sites lues le 25/12/2026. Les 4 premiers de chaque liste sont affichés au départ. */
export const EXTRA_CATALOG: Record<ExtraCategory, readonly Game[]> = {
  free: [
    { id: 'mots-croises', name: 'Mots croisés', kind: 'Grilles de force 1 à 4', url: 'https://mots-croises-gratuits.fr/grilles' },
    { id: 'sudoku', name: 'Sudoku', kind: 'Six niveaux', url: 'https://sudoku.com/fr' },
    { id: 'scrabble', name: 'Scrabble', kind: 'Site officiel, contre l’ordinateur', url: 'https://playscrabble.com/' },
    { id: 'mahjong', name: 'Mahjong', kind: 'Solitaire, par paires', url: 'https://foony.com/fr/games/mahjong-solitaire' },
    { id: 'echecs', name: 'Échecs', kind: 'Lichess, sans publicité', url: 'https://lichess.org/' },
    { id: 'demineur', name: 'Démineur', kind: 'Du débutant à l’expert', url: 'https://minesweeper.online/fr/' },
    { id: '2048', name: '2048', kind: 'La version originale', url: 'https://play2048.co/' },
    { id: 'solitaire', name: 'Solitaire', kind: 'Jeu de cartes', url: 'https://www.solitr.com/' },
  ],
  multi: [
    { id: 'limite-limite', name: 'Limite Limite', kind: 'Humour noir, pour adultes', url: 'https://limitelimiteenligne.com/' },
    { id: 'gartic-phone', name: 'Gartic Phone', kind: 'Téléphone arabe en dessins', url: 'https://garticphone.com/fr' },
    { id: 'geoguessr', name: 'GeoGuessr', kind: 'Lieu à deviner, en partie payant', url: 'https://www.geoguessr.com/' },
    { id: 'jklm', name: 'JKLM.FUN', kind: 'BombParty, PopSauce : mots et quiz', url: 'https://jklm.fun/' },
    { id: 'skribbl', name: 'skribbl.io', kind: 'Dessin à deviner', url: 'https://skribbl.io/' },
    { id: 'petit-bac', name: 'Petit Bac', kind: 'Un mot par catégorie', url: 'https://petit-bac.fr/' },
    { id: 'board-game-arena', name: 'Board Game Arena', kind: 'Jeux de société, avec un compte', url: 'https://fr.boardgamearena.com/' },
  ],
}

export const DEFAULT_EXTRAS: Record<ExtraCategory, readonly Game[]> = {
  free: EXTRA_CATALOG.free.slice(0, 4),
  multi: EXTRA_CATALOG.multi.slice(0, 4),
}
