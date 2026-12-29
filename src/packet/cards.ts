import type { HistoricEvent } from '../events/event'
import type { StoredHeadline } from '../games/db'
import { formatMonthDay, type Day } from '../lib/days'
import { TOPICS } from '../news/sources'
import { subjectOf, type Subject } from '../news/subjects'
import { countAndMedias } from '../subjects/text'
import { sideTitle, type Question } from '../question/questions'
import type { Fact } from '../today/facts'
import type { Quote } from '../today/quotes'
import type { Tone } from '../ui/components'
import type { Shared } from './share'

const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name

interface Base {
  id: string
  tone: Tone
  /** Petit texte en haut de la carte. */
  label: string
}
export type PacketCard = Base &
  ({ kind: 'news'; /** Nom du thème, toujours affiché au recto. */ topic?: string; headline: StoredHeadline; subject: Subject } | { kind: 'events'; events: HistoricEvent[]; lead: HistoricEvent } | { kind: 'quote'; quote: Quote } | { kind: 'fact'; fact: Fact } | { kind: 'question'; question: Question } | { kind: 'end' })

/** Couleurs de la maquette : jaune pour le sujet du jour, puis une par carte de la semaine. */
export const NEWS_TONES: readonly Tone[] = ['yellow', 'sky', 'pink', 'forest', 'lilac']

interface Content {
  /** Jour du paquet affiché. */
  day: Day
  news: readonly StoredHeadline[]
  /** Thèmes du profil : une carte d'un autre thème porte « Pour changer ». */
  themes?: readonly string[]
  /** Sujets de la semaine : chaque carte y retrouve les autres articles du sien. */
  subjects?: readonly Subject[]
  events: readonly HistoricEvent[]
  quote?: Quote
  fact?: Fact
  question?: Question
  /** Question déjà retournée un autre jour de la semaine : elle passe en dernier. */
  questionSeen?: boolean
}

/** Cartes du paquet, dans l'ordre de la spec. Ce qui manque est sauté : le paquet est plus court. */
export function buildCards({ day, news, themes, subjects = [], events, quote, fact, question, questionSeen = false }: Content): PacketCard[] {
  const cards: PacketCard[] = news.map((headline, i) => ({
    kind: 'news',
    id: headline.link,
    tone: NEWS_TONES[i % NEWS_TONES.length] ?? 'yellow',
    label: i === 0 ? 'Le sujet du jour' : themes && !themes.includes(headline.topic) ? 'Pour changer' : (topicName(headline.topic) ?? 'La semaine'),
    topic: topicName(headline.topic),
    headline,
    subject: subjectOf(subjects, headline),
  }))
  const [first, ...others] = events
  if (first) {
    const lead = others.reduce((best, e) => (e.text.length < best.text.length ? e : best), first)
    cards.push({ kind: 'events', id: 'ce-jour-la', tone: 'white', label: `Un ${formatMonthDay(day)}`, events: [...events], lead })
  }
  if (quote) cards.push({ kind: 'quote', id: 'citation', tone: 'orange', label: 'Pour passer la journée', quote })
  if (fact) cards.push({ kind: 'fact', id: 'geste', tone: 'lime', label: 'Le geste utile', fact })
  if (question) cards.splice(questionSeen ? cards.length : 1, 0, { kind: 'question', id: 'question', tone: 'lilac', label: 'La question de la semaine', question })
  cards.push({ kind: 'end', id: 'fin', tone: 'ink', label: 'Le paquet du jour est fini' })
  return cards
}

/** Titre et source d'une carte, pour la grille « Tout voir ». */
export function summaryOf(card: PacketCard): { title: string; source?: string } {
  switch (card.kind) {
    case 'news':
      return { title: card.headline.title, source: card.headline.source }
    case 'events':
      return { title: `${card.lead.year}. ${card.lead.text}`, source: 'Wikipédia' }
    case 'quote':
      return { title: `« ${card.quote.text} »`, source: card.quote.author }
    case 'fact':
      return { title: card.fact.text, source: card.fact.source }
    case 'question':
      return { title: card.question.text, source: card.question.sides.map((s) => s.who ?? sideTitle(s)).join(' ou ') }
    case 'end':
      return { title: 'C’est tout. On joue ?' }
  }
}

/** Ligne sous l'introduction : le nombre d'articles si le sujet en a plusieurs. */
export const coverageOf = (subject: Subject) => (subject.articles.length > 1 ? countAndMedias(subject) : null)

/** Ce que reçoit l'ami : le titre, la source et le lien vers la page d'origine. */
export function shareOf(card: PacketCard): Shared | null {
  if (card.kind === 'end') return null
  if (card.kind === 'question') {
    const { text, sides } = card.question
    return { text: [text, ...sides.map((s) => `${sideTitle(s)} : ${s.short}`), 'Et toi ?'].join('\n'), invite: 'La question de la semaine est sur Daily' }
  }
  const { title, source } = summaryOf(card)
  const url = card.kind === 'news' ? card.headline.link : card.kind === 'events' ? card.lead.url : card.kind === 'quote' ? card.quote.url : card.fact.url
  return { text: `${title} (${source})`, url }
}

/** Taille du titre selon sa longueur : les vrais titres sont plus longs que ceux de la maquette. */
export function titleSize(length: number): string {
  if (length <= 30) return 'text-6xl leading-[0.92]'
  if (length <= 55) return 'text-5xl leading-[0.95]'
  if (length <= 85) return 'text-[2.6rem] leading-[0.98]'
  if (length <= 125) return 'text-[2.1rem] leading-[1.02]'
  return 'text-[1.7rem] leading-[1.08]'
}
