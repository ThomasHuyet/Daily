import type { StoredHeadline } from '../games/db'

/** Un sujet : un ou plusieurs articles qui parlent de la même chose. */
export interface Subject {
  /** Article principal, dont la carte montre le titre et l'introduction. */
  lead: StoredHeadline
  /** Tous les articles : `lead`, puis les autres du plus récent au plus ancien. */
  articles: StoredHeadline[]
  /** Thèmes où ces articles sont parus. */
  topics: string[]
}

export const POLITICAL = new Set(['politique-france', 'politique-internationale'])
/** Fil en direct : son titre change sans cesse et l'article n'explique pas un sujet. */
export const LIVE = /^(en )?direct\b/i

const DAY_MS = 86_400_000
/** Deux articles trop éloignés dans le temps parlent rarement du même événement. */
const MAX_GAP_DAYS = 14
/** Un mot présent dans plus de titres que cela ne distingue plus rien (et rendrait le calcul lent). */
const MAX_SPREAD = 80

/** Adresse d'un article sans son suffixe de suivi : certains médias en mettent un différent dans chaque flux. */
export const articleOf = (h: { link: string }) => h.link.split('#')[0] ?? h.link

/** Au singulier (approximatif : « réseaux » et « réseau » se rejoignent). */
const singular = (w: string) => (w.length > 5 ? w.replace(/[sx]$/, '') : w)

/** Mots de titre trop courants pour rapprocher deux articles. */
const COMMON = new Set(
  (
    'afin aider ailleurs alors ancien ancienne annee apres article aucun augmentation augmenter aujourd aussi autant autre avait avant avec avenir avoir beaucoup besoin bien celebre centre certains cette chaque chez chiffre choix chose cinq comme comment ' +
    'comprendre conversation contre cote coup cout crise dans date debat debut decision deja dela depuis dernier derniere deux devant devenir devient devrait dire doit dont droit droite edito effet elle elles encore enfant enjeu entre entree entreprise epoque etait etat etre etude ' +
    'existe face faire fait faut femme fois font force fort grace grand grande gauche guerre haute heure histoire homme humain humaine image influence jeune jeux jouer jouez jour journee jusqu lecon leur limite loin longtemps lutte ' +
    'maire mais marche mesure mettre mieux milliard million mois moins mondial mondiale mort mourir nombre notre nous nouveau nouvel nouvelle parce parfois parler parti partie pays pendant penser perdu permet personne petit petite peut peuvent peur place plan plus plusieurs plutot politique possible pour pourquoi pourrait pousse pouvoir premier premiere prend presque prix probleme processu projet public publique ' +
    'quand quatre quel quelle question quiz raison raconte racontent rapport recherche record reduire reforme reseau ressource reste restent retour risque role sans sante science secteur selon semaine sens serait serie service seul seulement siecle situation social sociale sociau societe solution sommes sont sous souvent strategie strategique suite sujet systeme ' +
    'tant temps terre tester toujours tour tous tout toute travail travers trois trop trouve vers vert veut victime video vie ville vingt vivre voici vote votre vous vrai vraiment ' +
    'campagne candidat candidate deputee depute declare estime annonce affirme demande denonce accuse appelle assure explique propose revele reagit reagissent refuse soupconne condamne village habitant noel reveillon ' +
    'direct entretien podcast tribune replay lundi mardi mercredi jeudi vendredi samedi dimanche janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre noel ' +
    'with from that this have will after over says about what when more their they into your been than'
  )
    .split(' ')
    .map(singular),
)
/** Noms propres cités partout : pays, institutions, dirigeants, grandes marques, prénoms. Les partager ne prouve rien. */
const COMMON_NAMES = new Set(
  (
    'afrique africain africaine allemagne allemand allemande amerique americain americaine angleterre anglais asie belgique berlin bresil britannique bruxelle canada chine chinoi chinoise china espagne etats europe europeen europeenne francai francaise france gaza inde iran iranien israel israelien italie japon kiev londre ' +
    'macron marseille mediterranee monde moscou nord occident orient paris parisien pekin poutine royaume russe russie russia sud suisse syrie trump turquie ukraine ukrainien ukrainienne union unis washington ' +
    'assemblee conseil cour elysee gouvernement ministere ministre nationale parlement police president presidentielle republique senat election elections candidat ' +
    'amazon apple facebook google instagram microsoft netflix openai chatgpt tiktok youtube ' +
    'alain anne charle claire david donald emmanuel francois jean julie laurent louis marc marie marine martin michel nicola patrick paul philippe pierre saint sainte sophie thomas vladimir'
  )
    .split(' ')
    .map(singular),
)

/**
 * Régions, départements et grandes villes : deux faits divers en Moselle n'ont aucun lien. Un lieu
 * ne suffit donc jamais ; il peut seulement compléter un autre mot en commun.
 */
const PLACES = new Set(
  (
    'aisne allier alpes alsace anjou aquitaine ardeche ardenne ariege armor artois atlantique aube aude auvergne aveyron basque beauce belfort bordeaux bouches bourgogne bretagne brest caen cannes calai caledonie cantal champagne charente cher comtois comte correze corse cotentin creuse denis dijon dordogne doubs drome dunkerque essonne eure finistere garonne gascogne gers gironde grenoble guadeloupe guyane havre herault indre isere jura landes languedoc lille limoges limousin loire loiret lorraine lot lozere lyon maine manche marne marseille martinique mayenne mayotte metz meurthe meuse monaco montpellier morbihan moselle mulhouse nancy nantes nice nievre nime normandie occitanie oise orleans orne perigord picardie poitou polynesie provence pyrenees reims renne reunion rhin rhone rouen roussillon sarthe savoie seine somme strasbourg tarn toulon toulouse touraine tours var vaucluse vendee vienne villejuif vosges yonne yvelines ' +
    'chicago new york londres madrid rome geneve bruxelles jerusalem californie texas floride'
  )
    .split(' ')
    .map(singular),
)

function wordsOf(title: string): { word: string; capital: boolean; name: boolean }[] {
  return (title.match(/[\p{L}\p{N}]+/gu) ?? []).map((raw, i) => ({
    word: singular(raw.toLowerCase().replace(/œ/g, 'oe').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')),
    capital: /^\p{Lu}/u.test(raw),
    // Une majuscule en début de titre ne dit rien.
    name: i > 0 && /^\p{Lu}/u.test(raw),
  }))
}

/** Mots marquants d'un titre (sans accents, au singulier), et parmi eux ceux à majuscule et les noms propres. */
export function titleWords(title: string): { words: Set<string>; capitals: Set<string>; names: Set<string> } {
  const kept = wordsOf(title).filter(({ word }) => word.length >= 4 && !/^(\d+|[ivx]+e?)$/.test(word) && !COMMON.has(word) && !COMMON_NAMES.has(word))
  const pick = (list: typeof kept) => new Set(list.map((w) => w.word))
  return { words: pick(kept), capitals: pick(kept.filter((w) => w.capital)), names: pick(kept.filter((w) => w.name)) }
}

export type Title = ReturnType<typeof titleWords>

/** Nombre de mots marquants en commun. */
export const sharedWords = (a: Title, b: Title) => [...a.words].filter((w) => b.words.has(w)).length

/** Vrai si les deux titres citent le même nom propre peu courant, ou partagent deux mots marquants (dont un lieu au plus). */
export function sameStory(a: Title, b: Title): boolean {
  let shared = 0
  let place = 0
  for (const w of a.words) {
    if (!b.words.has(w)) continue
    if (PLACES.has(w)) {
      place = 1
      continue
    }
    // Nom propre sûr dans l'un des titres, à majuscule dans l'autre (il peut l'ouvrir).
    if ((a.names.has(w) && b.capitals.has(w)) || (b.names.has(w) && a.capitals.has(w))) return true
    shared++
  }
  return shared + place >= 2 && shared > 0
}

/**
 * Regroupe les articles par sujet avec des règles simples, sans IA (spec V3). En cas de doute, on ne regroupe pas.
 *
 * Chaque groupe se forme autour d'un article : les autres doivent lui être liés directement. Sans
 * cette règle, A lié à B et B lié à C mettraient ensemble A et C, qui n'ont parfois aucun rapport.
 */
export function groupSubjects(headlines: readonly StoredHeadline[]): Subject[] {
  const topicsOf = new Map<string, Set<string>>()
  const seen = new Set<string>()
  const articles = [...headlines]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((h) => {
      if (LIVE.test(h.title)) return false
      const link = articleOf(h)
      const title = `${h.source}:${h.title}`
      // Le même article peut paraître dans plusieurs thèmes : on le garde une fois, avec tous ses thèmes.
      topicsOf.set(link, (topicsOf.get(link) ?? new Set()).add(h.topic))
      if (seen.has(link) || seen.has(title)) return false
      seen.add(link).add(title)
      return true
    })
  const titles = articles.map((h) => titleWords(h.title))

  // Index mot → articles : on ne compare que les titres qui ont au moins un mot en commun.
  const byWord = new Map<string, number[]>()
  titles.forEach(({ words }, i) => words.forEach((w) => byWord.set(w, [...(byWord.get(w) ?? []), i])))
  const links = articles.map(() => new Set<number>())
  for (const list of byWord.values()) {
    if (list.length > MAX_SPREAD) continue
    for (const i of list)
      for (const j of list) {
        if (j <= i || links[i]?.has(j)) continue
        const [a, b, ta, tb] = [articles[i], articles[j], titles[i], titles[j]]
        if (!a || !b || !ta || !tb || Date.parse(a.publishedAt) - Date.parse(b.publishedAt) > MAX_GAP_DAYS * DAY_MS) continue
        if (sameStory(ta, tb)) {
          links[i]?.add(j)
          links[j]?.add(i)
        }
      }
  }

  // L'article le plus lié aux autres d'abord ; à égalité, le plus récent.
  const order = articles.map((_, i) => i).sort((a, b) => (links[b]?.size ?? 0) - (links[a]?.size ?? 0) || a - b)
  const taken = new Set<number>()
  const subjects: Subject[] = []
  for (const i of order) {
    const lead = articles[i]
    if (!lead || taken.has(i)) continue
    taken.add(i)
    const others = [...(links[i] ?? [])].filter((j) => !taken.has(j)).sort((a, b) => a - b)
    others.forEach((j) => taken.add(j))
    const members = [lead, ...others.flatMap((j) => articles[j] ?? [])]
    subjects.push({ lead, articles: members, topics: [...new Set(members.flatMap((h) => [...(topicsOf.get(articleOf(h)) ?? [])]))] })
  }
  return rankSubjects(subjects)
}

/**
 * Les sujets vus par le plus de médias d'abord, puis ceux qui ont le plus d'articles. Les articles seuls suivent, un média après l'autre : sinon ceux
 * qui publient cent titres par jour cacheraient les autres.
 */
function rankSubjects(subjects: Subject[]): Subject[] {
  const recent = [...subjects].sort((a, b) => b.lead.publishedAt.localeCompare(a.lead.publishedAt))
  const groups = recent.filter((s) => s.articles.length > 1).sort((a, b) => mediasOf(b.articles).length - mediasOf(a.articles).length || b.articles.length - a.articles.length)
  const rank = new Map<Subject, number>()
  const count = new Map<string, number>()
  const singles = recent.filter((s) => s.articles.length === 1)
  for (const s of singles) {
    const n = count.get(s.lead.source) ?? 0
    rank.set(s, n)
    count.set(s.lead.source, n + 1)
  }
  return [...groups, ...singles.sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0))]
}

/** Médias d'un sujet, sans doublon. */
export const mediasOf = (articles: readonly { source: string }[]) => [...new Set(articles.map((a) => a.source))]

/** Article d'un autre média sur le même sujet : l'« autre point de vue » de la carte. */
export const otherView = ({ lead, articles }: Subject) => articles.find((a) => a.source !== lead.source) ?? null

/** Fenêtres de l'onglet « Thèmes », en jours : on n'élargit que s'il manque des cartes. */
const WINDOWS = [7, 14, 31]
/** En dessous, on remonte plus loin dans le mois. */
const ENOUGH_CARDS = 5
export const MAX_CARDS = 10

/** Date du dernier article d'un sujet. */
const lastOf = (subject: Subject) => subject.articles.reduce((last, a) => (a.publishedAt > last ? a.publishedAt : last), '')

/** Vrai si l'article principal de la carte a déjà été affiché. Un sujet qui change d'article principal redevient nouveau. */
export const isSeen = (subject: Subject, seen: ReadonlySet<string>) => seen.has(articleOf(subject.lead))

/**
 * Dix cartes au plus : les sujets de la semaine, puis de plus anciens s'il y en a moins de cinq.
 * Les cartes déjà vues un autre jour passent après les nouvelles.
 */
export function pickCards(subjects: readonly Subject[], now = new Date(), seen: ReadonlySet<string> = new Set()): Subject[] {
  const cards: Subject[] = []
  for (const days of WINDOWS) {
    if (cards.length >= ENOUGH_CARDS) break
    const since = new Date(now.getTime() - days * DAY_MS).toISOString()
    cards.push(...subjects.filter((s) => !cards.includes(s) && lastOf(s) >= since))
  }
  return cards.sort((a, b) => Number(isSeen(a, seen)) - Number(isSeen(b, seen))).slice(0, MAX_CARDS)
}

/** Sujet politique raconté par un seul média : la fiche le signale (spec V3, « Équilibre »). */
export const isOneSided = (subject: Subject) => subject.topics.some((t) => POLITICAL.has(t)) && mediasOf(subject.articles).length === 1

/** Sujet qui contient cet article. S'il n'est dans aucun groupe (article plus ancien), il forme un sujet à lui seul. */
export function subjectOf(subjects: readonly Subject[], headline: StoredHeadline): Subject {
  const link = articleOf(headline)
  const found = subjects.find((s) => s.articles.some((a) => articleOf(a) === link))
  if (!found) return { lead: headline, articles: [headline], topics: [headline.topic] }
  return { ...found, lead: headline, articles: [headline, ...found.articles.filter((a) => articleOf(a) !== link)] }
}

/** Nom complet : au moins deux mots à majuscule qui se suivent, avec les particules (« Marine Le Pen », « Ursula von der Leyen »). */
const FULL_NAME = /(?<![\p{L}’'-])\p{Lu}\p{Ll}[\p{L}-]*(?: (?:(?:de|du|von|van|der|ben|al) )*\p{Lu}\p{Ll}[\p{L}-]*)+/gu

/** Mots de début de phrase, à ne pas prendre pour un prénom (« Au Sénégal », « Pourquoi Hanoukka »). */
const SENTENCE_START = /^(?:À|Après|Au|Aux|Avant|Avec|Ce|Ces|Cet|Cette|Chez|Comment|Contre|Dans|De|Depuis|Des|Du|En|Entre|Et|L[ae]s?|Mais|Où|Par|Pour|Pourquoi|Quand|Que|Quel|Quelle|Qui|Sans|Selon|Si|Sous|Sur|The|Un|Une|Vers)(?= )/u

/**
 * Nom à présenter dans la fiche : le nom complet que citent le plus d'articles du sujet, à condition
 * d'être dans un titre. Sinon rien : mieux vaut pas de repère qu'un repère à côté.
 */
export function nameToExplain(articles: readonly { title: string; summary: string }[]): string | null {
  const inTitles = articles.flatMap((a) => a.title.match(FULL_NAME) ?? []).map((name) => name.replace(SENTENCE_START, '').trim())
  const candidates = [...new Set(inTitles)].filter((name) => /\p{Lu}.* \p{Lu}/u.test(name) && name.length <= 60 && titleWords(`x ${name}`).names.size > 0)
  const cites = (name: string) => articles.filter((a) => `${a.title} ${a.summary}`.includes(name)).length
  return candidates.sort((a, b) => cites(b) - cites(a))[0] ?? null
}

/**
 * Vrai si ce texte de Wikipédia parle bien de la personne ou de la chose citée par le sujet, et pas d'un
 * homonyme : il partage un mot marquant avec les articles, ou les deux parlent de politique.
 */
export function isAbout(subject: Subject, name: string, text: string): boolean {
  if (subject.topics.some((t) => POLITICAL.has(t)) && /politi|ministre|député|sénat|maire|présiden/i.test(text)) return true
  const own = titleWords(name).words
  const known = titleWords(subject.articles.map((a) => `${a.title} ${a.summary}`).join(' ')).words
  return [...titleWords(text).words].some((w) => known.has(w) && !own.has(w))
}
