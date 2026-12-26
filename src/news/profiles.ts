import { AI_TOPIC } from './sources'

export interface Profile {
  id: string
  name: string
  /** Thèmes en tête, du plus au moins important. */
  topics: readonly string[]
  /** Médias préférés quand deux articles se valent, sauf en politique : là, tous les profils voient la même chose. */
  sources: readonly string[]
}

/** Profil par défaut : tous les thèmes suivis. Il ne se combine pas. */
export const CURIOUS = { id: 'curieux', name: 'Curieux' }

/** Profils de la révision V3, nommés par sujet et combinables. */
export const PROFILES: readonly Profile[] = [
  { id: 'ecologie', name: 'Écologie', topics: ['ecologie', 'sciences', 'economie'], sources: ['The Conversation', 'Basta!'] },
  { id: 'economie', name: 'Économie et finance', topics: ['economie', 'tech', AI_TOPIC, 'politique-france'], sources: ['The Conversation', 'Vie publique'] },
  { id: 'politique', name: 'Politique', topics: ['politique-france', 'politique-internationale', 'france'], sources: ['Vie publique', 'The Conversation', 'Basta!', 'Le Taurillon'] },
]

/** Nombre de thèmes quand on les choisit soi-même. */
export const MIN_THEMES = 3
export const MAX_THEMES = 5

/** Choix enregistré : des profils, ou des thèmes pris un par un. Les deux vides : « Curieux ». */
export interface ProfileChoice {
  profiles: string[]
  topics: string[]
}

const chosenProfiles = ({ profiles }: ProfileChoice) => PROFILES.filter((p) => profiles.includes(p.id))

/** Thèmes du choix. Avec plusieurs profils, on alterne : chacun place son premier thème, puis son deuxième. Vide pour « Curieux ». */
export function themesOf(choice: ProfileChoice): string[] {
  if (choice.topics.length > 0) return choice.topics
  const lists = chosenProfiles(choice).map((p) => p.topics)
  const longest = Math.max(0, ...lists.map((l) => l.length))
  return [...new Set(Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat())]
}

/** Thèmes de l'accueil, parmi ceux que l'on suit. Tous pour « Curieux », ou si aucun de ceux du profil n'est suivi. */
export function homeThemes(choice: ProfileChoice, followed: readonly string[]): string[] {
  const themes = themesOf(choice).filter((id) => followed.includes(id))
  return themes.length > 0 ? themes : [...followed]
}

export const favoredSources = (choice: ProfileChoice): string[] => (choice.topics.length > 0 ? [] : [...new Set(chosenProfiles(choice).flatMap((p) => p.sources))])

/** Nom affiché : « Curieux », « Écologie + Politique », ou « Thèmes choisis un par un ». */
export function profileName(choice: ProfileChoice): string {
  if (choice.topics.length > 0) return 'Thèmes choisis un par un'
  const names = chosenProfiles(choice).map((p) => p.name)
  return names.length > 0 ? names.join(' + ') : CURIOUS.name
}
