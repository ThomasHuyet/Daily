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
  /** Flux qui mélange les thèmes : dit si un article (titre et mots-clés du média, puis son adresse) va dans `topic`. */
  accepts?: (text: string, link: string) => boolean
}

const CONVERSATION = 'The Conversation'
const BASTA = 'Basta!'
const GLOBAL_VOICES = 'Global Voices'
const VIE_PUBLIQUE = 'Vie publique'
const TAURILLON = 'Le Taurillon'
const JUSTICE_INFO = 'JusticeInfo'
const QUADRATURE = 'La Quadrature du Net'
const SCIDEV = 'SciDev.Net'
const SERVICE_PUBLIC = 'Service Public'

export interface Media {
  /** Nom affiché, et `source` de ses articles. */
  name: string
  family: 'independant' | 'public'
  /** Comment le média se présente, en quelques mots (affiché sur les cartes). */
  note: string
  /** Média qui défend un point de vue : la fiche le rappelle. */
  engaged?: boolean
  /**
   * Usage permis par ses conditions : « gratuit » (app gratuite et sans pub) ou « commercial » (sans
   * restriction de ce côté). Un média réservé à l'usage personnel n'a pas sa place ici.
   */
  use: 'gratuit' | 'commercial'
}

export const FAMILIES: readonly { id: Media['family']; name: string }[] = [
  { id: 'independant', name: 'Médias indépendants' },
  { id: 'public', name: 'Information publique' },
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
  { name: JUSTICE_INFO, family: 'independant', note: 'Procès et réparations après les crimes de guerre', use: 'gratuit' },
  { name: QUADRATURE, family: 'independant', note: 'Média engagé : association de défense des libertés en ligne', engaged: true, use: 'commercial' },
  { name: SCIDEV, family: 'independant', note: 'Sciences, santé et climat en Afrique', use: 'commercial' },
  { name: SERVICE_PUBLIC, family: 'public', note: 'Droits et démarches, par les services de l’État (DILA)', use: 'commercial' },
  { name: VIE_PUBLIQUE, family: 'public', note: 'Le site d’information de l’État', use: 'commercial' },
]

export const mediaOf = (source: string) => MEDIAS.find((m) => m.name === source)

/** Médias activés sur un nouvel appareil : tous acceptent d'être repris dans une app gratuite. */
export const DEFAULT_SOURCES: readonly string[] = [CONVERSATION, BASTA, GLOBAL_VOICES, TAURILLON, JUSTICE_INFO, QUADRATURE, SCIDEV, SERVICE_PUBLIC, VIE_PUBLIQUE]
/** Médias ouverts ajoutés le 26/12/2026 : activés aussi sur les appareils qui avaient déjà choisi leurs sources. */
export const ADDED_SOURCES: readonly string[] = [TAURILLON, VIE_PUBLIQUE]
/** Même chose pour les médias ajoutés après le retrait de ceux à usage personnel. */
export const LATER_SOURCES: readonly string[] = [JUSTICE_INFO, QUADRATURE]
/** Et pour ceux choisis par Thomas le 26/12/2026 au soir. */
export const LATEST_SOURCES: readonly string[] = [SCIDEV, SERVICE_PUBLIC]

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

/** Étiquettes de The Conversation reprises en plus des sections, pour la politique, la tech et le sport. */
const CONVERSATION_TAGS: readonly [tag: string, topic: string][] = [
  ['union-europeenne-ue-20281', 'politique-internationale'],
  ['politique-21233', 'politique-france'],
  ['numerique-20824', 'tech'],
  ['reseaux-sociaux-20567', 'tech'],
  ['sport-20624', 'sport'],
  ['football-20898', 'sport'],
]

/** Appels aux dons et lettres d'info (« QSPTAG ») de La Quadrature du Net : ce ne sont pas des articles. */
const NOT_NEWS = /\b(soutenez|soutenir|dons?|QSPTAG)\b/i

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

/** Service Public n'a ni mots-clés ni rubriques : ses articles pour les entreprises, à part sur le site, vont en économie. */
const topicOfServicePublic = (text: string, link: string) => (link.startsWith('https://entreprendre.') ? 'economie' : topicOfPublicNews(text))

export const FEEDS: readonly Feed[] = [
  ...CONVERSATION_SECTIONS.map(([section, topic]): Feed => ({ source: CONVERSATION, topic, lang: 'fr', url: `https://theconversation.com/fr/${section}/articles.atom` })),
  ...CONVERSATION_TAGS.map(([tag, topic]): Feed => ({ source: CONVERSATION, topic, lang: 'fr', url: `https://theconversation.com/fr/topics/${tag}/articles.atom` })),
  { source: BASTA, topic: 'france', lang: 'fr', url: 'https://basta.media/spip.php?page=backend' },
  { source: GLOBAL_VOICES, topic: 'monde', lang: 'fr', url: 'https://fr.globalvoices.org/feed/' },

  { source: TAURILLON, topic: 'politique-internationale', lang: 'fr', url: 'https://www.taurillon.org/spip.php?page=backend' },
  { source: JUSTICE_INFO, topic: 'politique-internationale', lang: 'fr', url: 'https://www.justiceinfo.net/fr/feed' },
  { source: QUADRATURE, topic: 'tech', lang: 'fr', url: 'https://www.laquadrature.net/feed/', accepts: (text) => !NOT_NEWS.test(text) },
  ...['france', ...VIE_PUBLIQUE_TOPICS.map(([topic]) => topic)].map(
    (topic): Feed => ({ source: VIE_PUBLIQUE, topic, lang: 'fr', url: 'https://www.vie-publique.fr/actualites-feeds.xml', accepts: (text) => topicOfPublicNews(text) === topic }),
  ),
  ...['france', ...VIE_PUBLIQUE_TOPICS.map(([topic]) => topic)].map(
    (topic): Feed => ({
      source: SERVICE_PUBLIC,
      topic,
      lang: 'fr',
      url: 'https://www.service-public.gouv.fr/abonnements/rss/actu-actualites-particuliers.rss',
      accepts: (text, link) => topicOfServicePublic(text, link) === topic,
    }),
  ),
  ...['sciences', 'ecologie'].map(
    (topic): Feed => ({
      source: SCIDEV,
      topic,
      lang: 'fr',
      url: 'https://www.scidev.net/afrique-sub-saharienne/afrique-sub-saharienne_rss.xml',
      accepts: (text) => (topicOfPublicNews(text) === 'ecologie') === (topic === 'ecologie'),
    }),
  ),
]

export const feedsOf = (topicId: string) => FEEDS.filter((feed) => feed.topic === topicId)

const AI_WORDS =
  /(?<![\p{L}\p{N}-])(IA|IAs|AI|LLMs?|ChatGPT|OpenAI|Anthropic|DeepSeek|Mistral AI)(?![\p{L}\p{N}])|(?<!\p{L})([Ii]ntelligences? artificielles?|[Aa]rtificial intelligence|[Cc]hatbots?|[Dd]eepfakes?|[Mm]odèles? de langage)(?!\p{L})/u

/** Vrai si le titre parle d'IA. L'introduction ne compte pas : elle la cite souvent en passant. */
export const isAboutAi = (title: string) => AI_WORDS.test(title)

/** Sujets qu'au moins un des médias choisis alimente. */
export const isCovered = (topicId: string, sources: readonly string[]) => FEEDS.some((f) => (f.topic === topicId || topicId === AI_TOPIC) && sources.includes(f.source))
