import { dayOf, formatMonthDay } from '../lib/days'
import type { Headline } from '../news/headline'
import { mediaOf } from '../news/sources'
import { mediasOf, type Subject } from '../news/subjects'

const list = new Intl.ListFormat('fr-FR', { type: 'conjunction' })
const NUMBERS = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix']

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** « 3 articles, The Conversation et Basta! » */
export const countAndMedias = ({ articles }: Subject) => `${plural(articles.length, 'article')}, ${list.format(mediasOf(articles))}`

/** « 3 articles de 2 médias, du 15 au 23 décembre » */
export function countAndDates({ articles }: Subject): string {
  const days = articles.map((a) => dayOf(a.publishedAt)).sort()
  const [first = '', last = ''] = [days[0], days.at(-1)]
  const sameMonth = first.slice(0, 7) === last.slice(0, 7)
  const from = sameMonth ? (Number(first.slice(8)) === 1 ? '1er' : String(Number(first.slice(8)))) : formatMonthDay(first)
  const when = first === last ? `le ${formatMonthDay(first)}` : `du ${from} au ${formatMonthDay(last)}`
  const medias = mediasOf(articles)
  return `${plural(articles.length, 'article')} de ${medias.length === 1 ? medias[0] : plural(medias.length, 'média')}, ${when}`
}

/** Sous une carte : « Basta!, 21 décembre », ou le compte des articles si le sujet en a plusieurs. */
export const coverage = (subject: Subject) => (subject.articles.length > 1 ? countAndDates(subject) : sourceAndDate(subject.lead))

/** « Des chercheurs expliquent l’actualité », avec le nom du média devant quand la carte en cite plusieurs. */
export function presentation(source: string, named: boolean, own = false): string | null {
  const note = own ? 'Ton flux' : mediaOf(source)?.note
  if (!note || !named) return note ?? null
  return `${source} : ${note.charAt(0).toLowerCase()}${note.slice(1)}`
}

/** « Par Prénom Nom » */
export const byline = ({ author }: Pick<Headline, 'author'>) => (author ? `Par ${author}` : null)

/** « Trois articles pour comprendre » */
export const articlesTitle = (n: number) => (n === 1 ? 'L’article pour comprendre' : `${NUMBERS[n] ?? n} articles pour comprendre`)

/** « Deux articles de plus » */
export const othersTitle = (n: number) => `${NUMBERS[n] ?? n} article${n > 1 ? 's' : ''} de plus`

/** « The Conversation, 21 décembre » */
export const sourceAndDate = (h: Omit<Headline, 'summary'>) => `${h.source}, ${formatMonthDay(dayOf(h.publishedAt))}${h.lang === 'en' ? ', en anglais' : ''}`
