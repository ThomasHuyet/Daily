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

const FRANCEINFO = 'franceinfo'
const LE_MONDE = 'Le Monde'
// Le nom « BBC News » est l'attribution demandée par la BBC (pas de logo).
const BBC = 'BBC News'
const GUARDIAN = 'The Guardian'

/**
 * Médias vérifiés le 17/12/2026 (détail dans la fiche Daily du vault).
 * franceinfo, Le Monde et The Guardian : usage personnel et non commercial uniquement.
 */
export const FEEDS: readonly Feed[] = [
  { source: FRANCEINFO, topic: 'france', lang: 'fr', url: 'https://www.franceinfo.fr/france.rss' },
  { source: LE_MONDE, topic: 'france', lang: 'fr', url: 'https://www.lemonde.fr/societe/rss_full.xml' },

  { source: FRANCEINFO, topic: 'monde', lang: 'fr', url: 'https://www.franceinfo.fr/monde.rss' },
  { source: LE_MONDE, topic: 'monde', lang: 'fr', url: 'https://www.lemonde.fr/international/rss_full.xml' },
  { source: BBC, topic: 'monde', lang: 'en', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { source: GUARDIAN, topic: 'monde', lang: 'en', url: 'https://www.theguardian.com/world/rss' },

  { source: FRANCEINFO, topic: 'politique-france', lang: 'fr', url: 'https://www.franceinfo.fr/politique.rss' },
  { source: LE_MONDE, topic: 'politique-france', lang: 'fr', url: 'https://www.lemonde.fr/politique/rss_full.xml' },

  { source: BBC, topic: 'politique-internationale', lang: 'en', url: 'https://feeds.bbci.co.uk/news/politics/rss.xml' },
  { source: GUARDIAN, topic: 'politique-internationale', lang: 'en', url: 'https://www.theguardian.com/us-news/us-politics/rss' },

  { source: FRANCEINFO, topic: 'tech', lang: 'fr', url: 'https://www.franceinfo.fr/internet.rss' },
  { source: LE_MONDE, topic: 'tech', lang: 'fr', url: 'https://www.lemonde.fr/pixels/rss_full.xml' },
  { source: BBC, topic: 'tech', lang: 'en', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { source: GUARDIAN, topic: 'tech', lang: 'en', url: 'https://www.theguardian.com/technology/artificialintelligenceai/rss' },

  { source: FRANCEINFO, topic: 'sciences', lang: 'fr', url: 'https://www.franceinfo.fr/sciences.rss' },
  { source: LE_MONDE, topic: 'sciences', lang: 'fr', url: 'https://www.lemonde.fr/sciences/rss_full.xml' },
  { source: BBC, topic: 'sciences', lang: 'en', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
  { source: GUARDIAN, topic: 'sciences', lang: 'en', url: 'https://www.theguardian.com/science/rss' },

  { source: FRANCEINFO, topic: 'sport', lang: 'fr', url: 'https://www.franceinfo.fr/sports.rss' },
  { source: LE_MONDE, topic: 'sport', lang: 'fr', url: 'https://www.lemonde.fr/sport/rss_full.xml' },
  { source: BBC, topic: 'sport', lang: 'en', url: 'https://feeds.bbci.co.uk/sport/rss.xml' },
  { source: GUARDIAN, topic: 'sport', lang: 'en', url: 'https://www.theguardian.com/sport/rss' },
]

/** Médias dont la plupart des articles sont réservés aux abonnés : jamais dans le paquet du jour. */
export const SUBSCRIBER_ONLY: ReadonlySet<string> = new Set([LE_MONDE])

export const feedsOf = (topicId: string) => FEEDS.filter((feed) => feed.topic === topicId)
