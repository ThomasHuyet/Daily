import { Fragment, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMarkSeen } from '../news/seen'
import { TOPICS } from '../news/sources'
import { isOneSided, isSeen, mediasOf, type Subject } from '../news/subjects'
import { NEWS_TONES } from '../packet/cards'
import { TONES, ui } from '../ui/components'
import { DismissButton } from '../ui/DismissButton'
import { OtherView, SourceNote } from './SourceNote'
import { coverage } from './text'

export const PAGE = 10
const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name
export const toneOf = (i: number) => TONES[NEWS_TONES[i % NEWS_TONES.length] ?? 'yellow']
export const cardBox = 'relative flex h-full flex-col gap-2 rounded-[28px] bg-surface p-5'
/** Le lien du titre couvre toute la carte ; les autres liens passent au-dessus. */
export const wholeCard = 'after:absolute after:inset-0 after:rounded-[28px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-fg'
export const cardTitle = 'text-[26px] leading-[1.04] font-extrabold tracking-tight text-pretty [overflow-wrap:anywhere]'

/** Carte d'un sujet : titre, introduction, qui en parle, et l'autre point de vue s'il existe. */
function SubjectCard({ subject, index, to, topic = true, seen = false }: { subject: Subject; index: number; to: string; topic?: boolean; seen?: boolean }) {
  const { lead } = subject
  const card = useMarkSeen<HTMLElement>(lead.link)
  return (
    <article ref={card} className={`${toneOf(index)} ${cardBox}`}>
      {seen && <span className="w-fit rounded-full border border-current px-2.5 py-0.5 text-sm font-semibold">Déjà vue</span>}
      {topic && <span className="text-[15px] font-medium">{topicName(lead.topic)}</span>}
      <h3 className={cardTitle}>
        <Link to={to} className={wholeCard}>
          {lead.title}
        </Link>
      </h3>
      {lead.summary && <p className="line-clamp-4 text-[17px] leading-[1.35]">{lead.summary}</p>}
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {coverage(subject)}
            {lead.read && ', lu'}
          </p>
          <SourceNote source={lead.source} own={lead.own} named={mediasOf(subject.articles).length > 1} />
          {isOneSided(subject) && <p className="mt-1 text-sm font-semibold">Un seul point de vue disponible</p>}
          <OtherView subject={subject} className="relative z-10" />
        </div>
        <span className="relative z-10 -mr-2 -mb-2">
          <DismissButton subject={subject} />
        </span>
      </div>
    </article>
  )
}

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
            <SubjectCard subject={s} index={i} to={linkTo(s)} />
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

/** Position de chaque rangée : en refermant une fiche, on retrouve la carte qu'on avait ouverte. */
const positions = new Map<string, number>()

/** Rangée de cartes à glisser. */
export function CardRow({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const restored = useRef(false)
  return (
    <ul
      aria-label={label}
      ref={(row) => {
        if (!row || restored.current) return
        restored.current = true
        row.scrollLeft = positions.get(id) ?? 0
      }}
      onScroll={(e) => positions.set(id, e.currentTarget.scrollLeft)}
      className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:thin]"
    >
      {children}
    </ul>
  )
}

export const rowItem = 'w-[84%] max-w-[22rem] shrink-0 snap-start'

interface SubjectRowProps {
  id: string
  label: string
  subjects: readonly Subject[]
  linkTo: (subject: Subject) => string
  /** Première couleur : elle change d'une rangée à l'autre. */
  tone: number
  /** Affiche le thème de chaque carte (inutile si la rangée porte déjà son nom). */
  topic?: boolean
  /** Carte d'une autre nature, glissée en deuxième position. */
  extra?: ReactNode
  /** Articles déjà affichés un autre jour : leur carte le signale. */
  seen: ReadonlySet<string>
}

/** Rangée de sujets : un thème, ou « Mes intérêts ». */
export function SubjectRow({ id, label, subjects, linkTo, tone, topic = false, extra, seen }: SubjectRowProps) {
  return (
    <CardRow id={id} label={label}>
      {subjects.map((s, i) => (
        <Fragment key={s.lead.id}>
          <li className={rowItem}>
            <SubjectCard subject={s} index={tone + i + (extra && i > 0 ? 1 : 0)} to={linkTo(s)} topic={topic} seen={isSeen(s, seen)} />
          </li>
          {i === 0 && extra && <li className={rowItem}>{extra}</li>}
        </Fragment>
      ))}
      {subjects.length === 0 && extra && <li className={rowItem}>{extra}</li>}
    </CardRow>
  )
}
