/**
 * Catalogue de jeux quotidiens (spec V2) et jeux cochés par défaut (ceux de la V1). Chaque jeu s'ouvre sur son site officiel :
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

/**
 * Catalogue à cocher sur la page Jeux : seulement des jeux jouables gratuitement, sans compte obligatoire.
 * Liens officiels vérifiés le 17/12/2026, conditions d'accès revues le 26/12/2026.
 * Les 5 premiers sont les jeux par défaut.
 */
export const CATALOG: readonly Game[] = [
  ...DEFAULT_GAMES,
  { id: 'sutom', name: 'SUTOM', kind: 'Mot du jour (FR)', url: 'https://sutom.nocle.fr/' },
  { id: 'cemantix', name: 'Cémantix', kind: 'Mot par le sens (FR)', url: 'https://cemantix.certitudes.org/' },
  { id: 'pedantix', name: 'Pédantix', kind: 'Article Wikipédia à deviner (FR)', url: 'https://cemantix.certitudes.org/pedantix' },
  { id: 'contexto', name: 'Contexto', kind: 'Mot par le sens', url: 'https://contexto.me/' },
  { id: 'connections', name: 'Connections', kind: 'Groupes de 4 mots (EN)', url: 'https://www.nytimes.com/games/connections' },
  { id: 'strands', name: 'Strands', kind: 'Mots cachés à thème (EN)', url: 'https://www.nytimes.com/games/strands' },
  { id: 'mots-croises-du-jour', name: 'Mots croisés du jour', kind: 'Une grille par jour (FR)', url: 'https://mots-croises-gratuits.fr/' },
  { id: 'worldle', name: 'Worldle', kind: 'Pays par sa forme', url: 'https://worldle.teuteuf.fr/' },
  { id: 'globle', name: 'Globle', kind: 'Pays par proximité', url: 'https://globle-game.com/' },
  { id: 'tradle', name: 'Tradle', kind: 'Pays par ses exportations', url: 'https://oec.world/en/games/tradle' },
  { id: 'travle', name: 'Travle', kind: 'Itinéraire entre deux pays', url: 'https://travle.earth/' },
  { id: 'framed', name: 'Framed', kind: 'Film par ses images', url: 'https://framed.wtf/' },
  { id: 'nerdle', name: 'Nerdle', kind: 'Calcul du jour', url: 'https://www.nerdlegame.com/' },
  { id: 'waffle', name: 'Waffle', kind: 'Grille de mots à remettre en ordre (EN)', url: 'https://wafflegame.net/daily' },
  { id: 'metazooa', name: 'Metazooa', kind: 'Animal à deviner (EN)', url: 'https://metazooa.com/' },
]
