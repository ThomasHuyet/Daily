import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { db } from '../games/db'
import { dayOf, formatMonthDay } from '../lib/days'
import type { Headline } from '../news/headline'
import { lastDayHeadlines, markRead } from '../news/store'
import { toggleFavorite, useFavorites } from '../settings/settings'
import { Icon, ui } from '../ui/components'
import { shareOf, summaryOf, titleSize, type PacketCard } from './cards'
import { isCardWorthy } from './select'
import { share } from './share'

const bigButton = 'min-h-14 flex-1 rounded-[20px] text-lg'
const squareButton =
  'flex min-h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-(--button) text-fg focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none'

interface FaceProps {
  card: PacketCard
  flipped: boolean
  onFlip: () => void
}

/** Contenu d'une grande carte, au recto ou au verso. */
export function CardFace({ card, flipped, onFlip }: FaceProps) {
  switch (card.kind) {
    case 'news': {
      const h = card.headline
      if (flipped) return <NewsBack card={card} headline={h} topic={h.topic} onFlip={onFlip} />
      return (
        <Face label={card.label} actions={<FlipAndShare card={card} onFlip={onFlip} />}>
          <Title text={h.title} />
          {h.summary && <p className="mt-5 line-clamp-5 text-2xl leading-[1.3]">{h.summary}</p>}
          <p className="mt-3">{sourceAndDate(h)}</p>
        </Face>
      )
    }
    case 'events':
      if (flipped) {
        return (
          <Face label={card.label} actions={<FlipAndShare card={card} onFlip={onFlip} back />}>
            <ul className="mt-4 divide-y divide-line">
              {card.events.map((e) => (
                <li key={e.url + e.year} className="py-3 first:pt-0">
                  <h2 className="text-2xl font-extrabold">{e.year}</h2>
                  <p className="mt-1 text-lg leading-snug">{e.text}</p>
                  <a href={e.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center font-medium underline">
                    Lire sur Wikipédia
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-sm">
              Textes de Wikipédia, légendes retirées,{' '}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer" className="underline">
                licence CC BY-SA 4.0
              </a>
              .
            </p>
          </Face>
        )
      }
      return (
        <Face label={card.label} actions={<FlipAndShare card={card} onFlip={onFlip} />}>
          <h2 className="mt-3 text-8xl leading-[0.9] font-extrabold tracking-tight">{card.lead.year}</h2>
          <p className="mt-5 text-[1.7rem] leading-[1.2] font-semibold">{card.lead.text}</p>
          <p className="mt-3">Wikipédia{card.events.length > 1 && `, et ${card.events.length - 1} autre${card.events.length > 2 ? 's' : ''} au verso`}</p>
        </Face>
      )
    case 'quote':
      return (
        <Face label={card.label} actions={<SourceAndShare card={card} url={card.quote.url} />}>
          <figure>
            <blockquote>
              <Title text={`« ${card.quote.text} »`} />
            </blockquote>
            <figcaption className="mt-5 text-xl leading-snug">
              {card.quote.author}, <cite>{card.quote.work}</cite>
              {card.quote.translation && ` (${card.quote.translation})`}
            </figcaption>
          </figure>
        </Face>
      )
    case 'fact':
      return (
        <Face label={card.label} actions={<SourceAndShare card={card} url={card.fact.url} />}>
          <Title text={card.fact.text} />
          <p className="mt-5 text-xl">{card.fact.source}</p>
        </Face>
      )
    case 'end':
      return (
        <Face
          label={card.label}
          actions={
            <Link to="/jeux" className={`${ui.primary} ${bigButton} w-full`}>
              Jouer
            </Link>
          }
        >
          <h2 className="mt-3 text-7xl leading-[0.92] font-extrabold tracking-tight">{summaryOf(card).title}</h2>
          <p className="mt-6 text-2xl leading-[1.3]">Le prochain paquet arrive demain.</p>
        </Face>
      )
  }
}

/** Mise en page commune : le texte défile s'il est trop long pour l'écran, les boutons restent en bas. */
function Face({ label, corner, children, actions }: { label: string; corner?: ReactNode; children: ReactNode; actions: ReactNode }) {
  return (
    <>
      <div className="flex shrink-0 items-center justify-between">
        <p className="text-[17px] font-medium">{label}</p>
        {corner}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">{children}</div>
      <div className="mt-4 shrink-0">{actions}</div>
    </>
  )
}

function Title({ text }: { text: string }) {
  return <h2 className={`mt-3 font-extrabold tracking-tight text-pretty [overflow-wrap:anywhere] ${titleSize(text.length)}`}>{text}</h2>
}

function FlipAndShare({ card, onFlip, back = false }: { card: PacketCard; onFlip: () => void; back?: boolean }) {
  return (
    <ShareRow card={card}>
      <button type="button" onClick={onFlip} className={`${ui.primary} ${bigButton}`}>
        {back ? 'Revenir au recto' : 'Retourner la carte'}
      </button>
    </ShareRow>
  )
}

function SourceAndShare({ card, url }: { card: PacketCard; url: string }) {
  return (
    <ShareRow card={card}>
      <a href={url} target="_blank" rel="noopener noreferrer" className={`${ui.primary} ${bigButton}`}>
        Voir la source
      </a>
    </ShareRow>
  )
}

/** Bouton principal, puis « Envoyer à un ami » : la feuille de partage du téléphone, ou une copie sur PC. */
function ShareRow({ card, children }: { card: PacketCard; children: ReactNode }) {
  const [message, setMessage] = useState('')
  const content = shareOf(card)

  async function send() {
    if (!content) return
    const outcome = await share(content)
    setMessage(outcome === 'copied' ? 'Copié : colle-le dans un message à ton ami.' : outcome === 'failed' ? 'Le partage n’a pas marché sur ce navigateur.' : '')
  }

  return (
    <>
      <p role="status" className="text-sm font-medium not-empty:mb-2">
        {message}
      </p>
      <div className="flex gap-2">
        {children}
        <button type="button" onClick={() => void send()} aria-label="Envoyer à un ami" title="Envoyer à un ami" className={squareButton}>
          <Icon name="send" size={24} />
        </button>
      </div>
    </>
  )
}

/** Verso d'une news : l'intro entière, l'article, et d'autres titres du même thème. */
function NewsBack({ card, headline, topic, onFlip }: { card: PacketCard; headline: Headline; topic: string; onFlip: () => void }) {
  const favorites = useFavorites()
  const others = useLiveQuery(
    async () => (await lastDayHeadlines(db)).filter((h) => h.topic === topic && h.link !== headline.link && isCardWorthy(h)).slice(0, 3),
    [topic, headline.link],
  )
  const favorite = favorites?.some((f) => f.link === headline.link) ?? false
  const read = (link: string) => void markRead(db, link, topic, dayOf())

  return (
    <Face
      label={sourceAndDate(headline)}
      corner={
        <span className="-my-2 -mr-2 flex">
          <button
            type="button"
            onClick={() => void toggleFavorite(db, headline)}
            aria-pressed={favorite}
            aria-label={favorite ? 'Retirer des favoris' : 'Garder en favori'}
            title={favorite ? 'Retirer des favoris' : 'Garder en favori'}
            className="flex size-11 items-center justify-center rounded-xl"
          >
            <Icon name="star" size={24} filled={favorite} />
          </button>
          <button type="button" onClick={onFlip} aria-label="Revenir au recto" title="Revenir au recto" className="flex size-11 items-center justify-center rounded-xl">
            <Icon name="flip" size={24} />
          </button>
        </span>
      }
      actions={
        <ShareRow card={card}>
          <a href={headline.link} target="_blank" rel="noopener noreferrer" onClick={() => read(headline.link)} className={`${ui.primary} ${bigButton}`}>
            Lire l’article
          </a>
        </ShareRow>
      }
    >
      <h2 className="mt-3 text-[1.6rem] leading-[1.1] font-extrabold tracking-tight">{headline.title}</h2>
      {headline.summary && <p className="mt-3 text-lg leading-[1.38]">{headline.summary}</p>}
      {others && others.length > 0 && (
        <section className="mt-5">
          <h3 className="text-lg font-extrabold">Aussi dans l’actu</h3>
          <ul className="mt-1 divide-y divide-line">
            {others.map((h) => (
              <li key={h.link}>
                <a href={h.link} target="_blank" rel="noopener noreferrer" onClick={() => read(h.link)} className="block py-2.5 leading-snug font-medium hover:underline">
                  {h.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Face>
  )
}

const sourceAndDate = (h: Headline) => `${h.source}, ${formatMonthDay(dayOf(h.publishedAt))}`
