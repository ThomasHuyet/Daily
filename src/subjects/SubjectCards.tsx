import { Link } from 'react-router'
import { TOPICS } from '../news/sources'
import type { Subject } from '../news/subjects'
import { NEWS_TONES } from '../packet/cards'
import { TONES, ui } from '../ui/components'
import { countAndMedias } from './text'

export const PAGE = 10
const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name

interface SubjectCardsProps {
  subjects: readonly Subject[]
  count: number
  onMore: () => void
  linkTo: (subject: Subject) => string
}

/** Une carte de couleur par sujet, dix à la fois. `linkTo` donne l'adresse de la fiche. */
export function SubjectCards({ subjects, count, onMore, linkTo }: SubjectCardsProps) {
  return (
    <>
      <ul className="grid gap-2.5 md:grid-cols-2">
        {subjects.slice(0, count).map((s, i) => (
          <li key={s.lead.id}>
            <Link
              to={linkTo(s)}
              className={`${TONES[NEWS_TONES[i % NEWS_TONES.length] ?? 'yellow']} flex h-full flex-col gap-2 rounded-[28px] bg-surface p-5 focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none`}
            >
              <span className="text-[15px] font-medium">{topicName(s.lead.topic)}</span>
              <h2 className="text-[26px] leading-[1.04] font-extrabold tracking-tight text-pretty [overflow-wrap:anywhere]">{s.lead.title}</h2>
              {s.lead.summary && <p className="line-clamp-4 text-[17px] leading-[1.35]">{s.lead.summary}</p>}
              <span className="mt-auto text-sm">{countAndMedias(s)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {subjects.length > count && (
        <button type="button" onClick={onMore} className={`${ui.onPage} mt-2.5 min-h-14 w-full rounded-[20px] text-lg`}>
          Voir plus de sujets
        </button>
      )}
    </>
  )
}
