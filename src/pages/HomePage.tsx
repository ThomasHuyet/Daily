import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { db } from '../games/db'
import { formatMonthDay, formatWeekday, type Day } from '../lib/days'
import { useToday } from '../lib/useToday'
import { homeThemes } from '../news/profiles'
import { markSeen, SEEN_AFTER } from '../news/seen'
import { WEEK } from '../news/store'
import { useSubjects } from '../news/useSubjects'
import { buildCards, summaryOf, type PacketCard } from '../packet/cards'
import { Deck } from '../packet/Deck'
import { PacketGrid } from '../packet/PacketGrid'
import type { Packet } from '../packet/store'
import { usePacket, type PacketStatus } from '../packet/usePacket'
import { questionOfWeek } from '../question/questions'
import { useWasFlipped } from '../question/store'
import { useProfile, useTodayCard, useTopicSettings } from '../settings/settings'
import { FACTS } from '../today/facts'
import { pickOfDay } from '../today/pick'
import { QUOTES } from '../today/quotes'
import { Icon, ui } from '../ui/components'
import { isFirstVisit } from '../welcome/store'
import { WelcomePage } from './WelcomePage'

/** Les questions de la première visite sur un appareil neuf, sinon le paquet du jour. Rien ne se charge avant la réponse. */
export function HomePage() {
  const first = useLiveQuery(() => isFirstVisit(db), [])
  if (first === undefined) return null
  return first ? <WelcomePage /> : <TodayPage />
}

/**
 * Page Aujourd'hui (spec V3) : le paquet du jour, une grande carte à la fois.
 * Sur PC, la carte ouverte est à gauche et le reste du paquet à droite.
 */
function TodayPage() {
  const today = useToday()
  const { packet, status } = usePacket(today)
  const shown = useTodayCard()
  const profile = useProfile()
  const topics = useTopicSettings()
  const subjects = useSubjects(WEEK)
  const questionSeen = useWasFlipped(today)
  const cards = useMemo(() => {
    if (packet === undefined || questionSeen === undefined || !shown || !profile || !topics) return null
    return buildCards({
      day: packet?.day ?? today,
      news: packet?.news ?? [],
      themes: homeThemes(profile, topics.filter((t) => t.followed).map((t) => t.id)),
      subjects,
      events: packet?.events ?? [],
      quote: shown.quote ? pickOfDay(QUOTES, today) : undefined,
      fact: shown.fact ? pickOfDay(FACTS, today) : undefined,
      question: shown.question ? questionOfWeek(today) : undefined,
      questionSeen,
    })
  }, [packet, subjects, shown, profile, topics, today, questionSeen])
  if (!cards) return null

  // Tant que les news du jour arrivent, on n'ouvre pas un paquet qui changerait sous les yeux.
  if (status === 'loading' && packet?.day !== today) {
    return (
      <>
        <Header today={today} count={9} position={0} />
        <p role="status" className="tone-yellow mx-auto flex min-h-[26rem] max-w-[27rem] items-end rounded-[34px] bg-surface p-6 text-5xl leading-[0.95] font-extrabold tracking-tight">
          Ton paquet du jour se prépare…
        </p>
      </>
    )
  }
  return <PacketView today={today} cards={cards} packet={packet ?? null} status={status} />
}

function PacketView({ today, cards, packet, status }: { today: Day; cards: readonly PacketCard[]; packet: Packet | null; status: PacketStatus }) {
  const [params, setParams] = useSearchParams()
  const index = Math.min(Math.max(Number.parseInt(params.get('carte') ?? '1', 10) || 1, 1), cards.length) - 1
  const all = params.get('vue') === 'tout'
  const active = cards[index]
  const rest = cards.filter((c) => c !== active)
  // La carte ouverte compte aussi comme vue dans l'onglet « Thèmes ».
  const link = active?.kind === 'news' ? active.headline.link : undefined
  useEffect(() => {
    if (!link) return
    const timer = setTimeout(() => void markSeen(db, link), SEEN_AFTER)
    return () => clearTimeout(timer)
  }, [link])
  const open = (i: number) => setParams(i === 0 ? {} : { carte: String(i + 1) }, { replace: true })
  // La dernière carte invite à jouer : elle ne compte pas dans le paquet.
  const count = cards.length - 1

  let note = ''
  if (packet && packet.day !== today) note = `Pas de connexion aux news : voici ton paquet du ${formatMonthDay(packet.day)}.`
  else if (!packet?.news.length) note = status === 'error' ? 'Impossible de charger les news. Vérifie ta connexion puis rouvre Daily.' : 'Pas de news pour tes sujets aujourd’hui.'

  return (
    <div className="lg:grid lg:grid-cols-[26.875rem_minmax(0,1fr)] lg:gap-7">
      {/* overflow-x-clip : la carte précédente, sortie à gauche, ne dépasse ni sur le menu ni de l'écran. */}
      <div className={`-mx-4 overflow-x-clip px-4 ${all ? 'hidden lg:block' : ''}`}>
        <div className="mx-auto max-w-[27rem]">
          <Header today={today} count={count} position={index} />
          {note && <p className="mb-3 font-medium text-muted">{note}</p>}
          <Deck cards={cards} index={index} onMove={open} />
          <p className="sr-only" aria-live="polite">
            {active && (index < count ? `Carte ${index + 1} sur ${count} : ${summaryOf(active).title}` : summaryOf(active).title)}
          </p>
          <div className="mt-2.5 flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => open(index - 1)} disabled={index === 0} aria-label="Carte précédente" className={step}>
                <Icon name="back" />
              </button>
              <button type="button" onClick={() => open(index + 1)} disabled={index === count} className={`${step} gap-1`}>
                <span className="lg:hidden">{index === 0 ? 'Glisse pour la suite' : 'Suivante'}</span>
                <span className="hidden lg:inline">Carte suivante</span>
                <span className="rotate-180">
                  <Icon name="back" />
                </span>
              </button>
            </div>
            <button type="button" onClick={() => setParams({ ...(index > 0 && { carte: String(index + 1) }), vue: 'tout' })} className={`${ui.onPage} lg:hidden`}>
              Tout voir
            </button>
          </div>
        </div>
      </div>
      <section className={all ? '' : 'hidden lg:block'} aria-labelledby="reste-titre">
        <div className="mb-3.5 flex min-h-11 items-center justify-between gap-3">
          <h2 id="reste-titre" className="text-2xl font-extrabold lg:text-lg lg:font-medium">
            Le reste du paquet
          </h2>
          <button type="button" onClick={() => open(index)} className={`${ui.onPage} lg:hidden`}>
            Une par une
          </button>
        </div>
        <PacketGrid cards={rest} onOpen={(card) => open(cards.indexOf(card))} />
      </section>
    </div>
  )
}

const step =
  'flex min-h-11 min-w-11 items-center justify-center rounded-xl px-1 font-medium hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-35 disabled:hover:bg-transparent'

/** Nom de l'app, date, et une barre par carte. */
function Header({ today, count, position }: { today: Day; count: number; position: number }) {
  return (
    <header className="mx-auto mb-3.5 max-w-[27rem] px-1 lg:mb-3.5">
      <div className="flex items-baseline justify-between gap-4 lg:min-h-8">
        <h1 className="text-2xl font-extrabold lg:sr-only">Daily</h1>
        <p className="font-medium first-letter:uppercase lg:text-lg">{formatWeekday(today)}</p>
      </div>
      <div role="img" aria-label={position < count ? `Carte ${position + 1} sur ${count}` : 'Paquet fini'} className="mt-3 flex gap-[5px]">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= position ? 'bg-fg' : 'bg-line'}`} />
        ))}
      </div>
    </header>
  )
}
