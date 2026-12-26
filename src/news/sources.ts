/**
 * Sujets, médias et flux RSS.
 *
 * La fonction serveur (api/news.ts) ne lit que les flux de cette liste : elle
 * ne peut pas servir à charger un autre site. Ajouter un média = une PR, après
 * vérification de ses conditions d'utilisation (notée dans la fiche du vault).
 */
export interface Topic {
  id: string
  name: string
}

/** Thème sans flux : il réunit les articles de tous les autres thèmes dont le titre parle d'IA. */
export const AI_TOPIC = 'ia'

export const TOPICS: readonly Topic[] = [
  { id: 'france', name: 'Actu France' },
  { id: 'monde', name: 'Monde' },
  { id: 'politique-france', name: 'Politique France' },
  { id: 'politique-internationale', name: 'Politique internationale' },
  { id: 'tech', name: 'Tech' },
  { id: AI_TOPIC, name: 'Intelligence artificielle' },
  { id: 'sciences', name: 'Sciences et santé' },
  { id: 'sport', name: 'Sport' },
  { id: 'ecologie', name: 'Écologie' },
  { id: 'economie', name: 'Économie' },
  { id: 'culture', name: 'Culture et histoire' },
]

export interface Feed {
  /** Nom du média affiché sous chaque titre. */
  source: string
  topic: string
  lang: 'fr' | 'en'
  url: string
  /** Flux qui mélange les thèmes : dit si un article (titre et mots-clés du média) va dans `topic`. */
  accepts?: (text: string) => boolean
}

const FRANCEINFO = 'franceinfo'
const LE_MONDE = 'Le Monde'
// Le nom « BBC News » est l'attribution demandée par la BBC (pas de logo).
const BBC = 'BBC News'
const GUARDIAN = 'The Guardian'
const CONVERSATION = 'The Conversation'
const BASTA = 'Basta!'
const GLOBAL_VOICES = 'Global Voices'
const VIE_PUBLIQUE = 'Vie publique'
const TAURILLON = 'Le Taurillon'

export interface Media {
  /** Nom affiché, et `source` de ses articles. */
  name: string
  family: 'independant' | 'public' | 'grand' | 'abonnes'
  /** Comment le média se présente, en quelques mots (affiché sur les cartes). */
  note: string
  /** Média qui défend un point de vue : la fiche le rappelle. */
  engaged?: boolean
  /**
   * Usage permis par ses conditions : « personnel » (à retirer avant d'inviter des amis),
   * « gratuit » (app gratuite et sans pub), « commercial » (sans restriction de ce côté).
   */
  use: 'personnel' | 'gratuit' | 'commercial'
}

export const FAMILIES: readonly { id: Media['family']; name: string }[] = [
  { id: 'independant', name: 'Médias indépendants' },
  { id: 'public', name: 'Information publique' },
  { id: 'grand', name: 'Grands médias' },
  { id: 'abonnes', name: 'Réservés aux abonnés' },
]

/**
 * Médias vérifiés entre le 17/12/2026 et le 26/12/2026 (détail dans la fiche Daily du vault).
 * On n'affiche que le titre, l'introduction et le lien, sans les modifier.
 */
export const MEDIAS: readonly Media[] = [
  { name: CONVERSATION, family: 'independant', note: 'Des chercheurs expliquent l’actualité', use: 'commercial' },
  { name: BASTA, family: 'independant', note: 'Média engagé : social, écologie, démocratie', engaged: true, use: 'gratuit' },
  { name: GLOBAL_VOICES, family: 'independant', note: 'Le monde raconté par ses habitants, traduit en français', use: 'commercial' },
  { name: TAURILLON, family: 'independant', note: 'Magazine des Jeunes Européens, pour une Europe fédérale', engaged: true, use: 'commercial' },
  { name: VIE_PUBLIQUE, family: 'public', note: 'Le site d’information de l’État', use: 'commercial' },
  { name: FRANCEINFO, family: 'grand', note: 'L’info en continu du service public', use: 'personnel' },
  { name: BBC, family: 'grand', note: 'Service public britannique, en anglais', use: 'personnel' },
  { name: GUARDIAN, family: 'grand', note: 'Quotidien britannique, en anglais', use: 'personnel' },
  { name: LE_MONDE, family: 'abonnes', note: 'La plupart des articles demandent un abonnement', use: 'personnel' },
]

export const mediaOf = (source: string) => MEDIAS.find((m) => m.name === source)

/** Médias activés sur un nouvel appareil : ceux qui acceptent d'être repris dans une app gratuite. */
export const DEFAULT_SOURCES: readonly string[] = [CONVERSATION, BASTA, GLOBAL_VOICES, TAURILLON, VIE_PUBLIQUE]
/** Médias ouverts ajoutés le 26/12/2026 : activés aussi sur les appareils qui avaient déjà choisi leurs sources. */
export const ADDED_SOURCES: readonly string[] = [TAURILLON, VIE_PUBLIQUE]
/** Appareil qui utilisait déjà Daily : les médias gratuits qu'il lisait restent activés. */
export const EARLIER_SOURCES: readonly string[] = [...DEFAULT_SOURCES, FRANCEINFO, BBC, GUARDIAN]

/** Sections de The Conversation reprises (pas tout le site), avec leur sujet dans Daily. */
const CONVERSATION_SECTIONS: readonly [section: string, topic: string][] = [
  ['education', 'france'],
  ['international', 'monde'],
  ['politique', 'politique-france'],
  ['technologie', 'tech'],
  ['sante', 'sciences'],
  ['environnement', 'ecologie'],
  ['economie', 'economie'],
  ['arts', 'culture'],
  ['histoire', 'culture'],
]

/**
 * Vie publique n'a qu'un flux pour tout. Chaque article va dans le premier thème dont un mot apparaît
 * dans son titre ou ses mots-clés, et dans « Actu France » sinon.
 */
const VIE_PUBLIQUE_TOPICS: readonly [topic: string, words: RegExp][] = [
  ['politique-france', /\b(elections?|electorale?s?|parlement|assemblee nationale|senat|gouvernement|premier ministre|partis? politiques?|constitution|referendum)\b/],
  ['politique-internationale', /\b(onu|otan|ue|union europeenne|commission europeenne|parlement europeen|diplomatie|politique etrangere|relations (economiques )?internationales|commerce international)\b/],
  ['ecologie', /\b(environnement|ecologi\w+|climat\w*|biodiversite|pesticides?|pollution|dechets?|energies?|nucleaires?|eau)\b/],
  ['economie', /\b(budget|finances publiques|dette|fiscalite|impots?|emploi|chomage|inflation|commerce|entreprises?|epargne|salaires?)\b/],
  ['sciences', /\b(sante|hopita(l|ux)|medicaments?|maladies?|recherche scientifique)\b/],
]

export function topicOfPublicNews(text: string): string {
  const folded = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return VIE_PUBLIQUE_TOPICS.find(([, words]) => words.test(folded))?.[0] ?? 'france'
}

export const FEEDS: readonly Feed[] = [
  ...CONVERSATION_SECTIONS.map(([section, topic]): Feed => ({ source: CONVERSATION, topic, lang: 'fr', url: `https://theconversation.com/fr/${section}/articles.atom` })),
  { source: BASTA, topic: 'france', lang: 'fr', url: 'https://basta.media/spip.php?page=backend' },
  { source: GLOBAL_VOICES, topic: 'monde', lang: 'fr', url: 'https://fr.globalvoices.org/feed/' },

  { source: TAURILLON, topic: 'politique-internationale', lang: 'fr', url: 'https://www.taurillon.org/spip.php?page=backend' },
  ...['france', ...VIE_PUBLIQUE_TOPICS.map(([topic]) => topic)].map(
    (topic): Feed => ({ source: VIE_PUBLIQUE, topic, lang: 'fr', url: 'https://www.vie-publique.fr/actualites-feeds.xml', accepts: (text) => topicOfPublicNews(text) === topic }),
  ),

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
export const SUBSCRIBER_ONLY: ReadonlySet<string> = new Set(MEDIAS.filter((m) => m.family === 'abonnes').map((m) => m.name))

export const feedsOf = (topicId: string) => FEEDS.filter((feed) => feed.topic === topicId)

const AI_WORDS =
  /(?<![\p{L}\p{N}-])(IA|IAs|AI|LLMs?|ChatGPT|OpenAI|Anthropic|DeepSeek|Mistral AI)(?![\p{L}\p{N}])|(?<!\p{L})([Ii]ntelligences? artificielles?|[Aa]rtificial intelligence|[Cc]hatbots?|[Dd]eepfakes?|[Mm]odèles? de langage)(?!\p{L})/u

/** Vrai si le titre parle d'IA. L'introduction ne compte pas : elle la cite souvent en passant. */
export const isAboutAi = (title: string) => AI_WORDS.test(title)

/** Sujets qu'au moins un des médias choisis alimente. */
export const isCovered = (topicId: string, sources: readonly string[]) => FEEDS.some((f) => (f.topic === topicId || topicId === AI_TOPIC) && sources.includes(f.source))
