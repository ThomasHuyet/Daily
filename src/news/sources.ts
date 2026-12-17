/**
 * Sujets et flux RSS de la V1.
 *
 * La fonction serveur (api/news.ts) ne lit que les flux de cette liste : elle
 * ne peut pas servir à charger un autre site. Ajouter un média = une PR, après
 * vérification de ses conditions d'utilisation (notée dans la fiche du vault).
 */
export interface Topic {
  id: string
  name: string
}

export const TOPICS: readonly Topic[] = [
  { id: 'france', name: 'Actu France' },
  { id: 'monde', name: 'Monde' },
  { id: 'politique-france', name: 'Politique France' },
  { id: 'politique-internationale', name: 'Politique internationale' },
  { id: 'tech', name: 'Tech et IA' },
  { id: 'sciences', name: 'Sciences' },
  { id: 'sport', name: 'Sport' },
]

export interface Feed {
  /** Nom du média affiché sous chaque titre. */
  source: string
  topic: string
  lang: 'fr' | 'en'
  url: string
}

/** Vide tant que les conditions d'utilisation des médias ne sont pas vérifiées. */
export const FEEDS: readonly Feed[] = []

export const feedsOf = (topicId: string) => FEEDS.filter((feed) => feed.topic === topicId)
