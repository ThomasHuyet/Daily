import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { markRead } from '../news/store'
import { isOneSided, mediasOf } from '../news/subjects'
import { useReference } from '../news/useSubjects'
import { sideTitle } from '../question/questions'
import { OtherView, SourceNote } from '../subjects/SourceNote'
import { byline, othersTitle, sourceAndDate } from '../subjects/text'
import { DismissButton } from '../ui/DismissButton'
import { FavoriteButton } from '../ui/FavoriteButton'
import { Icon, ui } from '../ui/components'
import { coverageOf, shareOf, summaryOf, titleSize, type PacketCard } from './cards'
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
      if (flipped) return <NewsBack card={card} onFlip={onFlip} />
      return (
        <Face
          label={<span className="inline-block rounded-full bg-(--button) px-4 py-1.5 text-lg leading-snug font-bold">{card.topic ?? card.label}</span>}
          corner={
            <span className="-my-2 -mr-2">
              <DismissButton subject={card.subject} />
            </span>
          }
          actions={<FlipAndShare card={card} onFlip={onFlip} />}
        >
          {/* L'introduction n'est qu'au verso : le recto dit de quoi il s'agit et qui en parle. */}
          <div className="flex min-h-full flex-col">
            {card.topic && card.label !== card.topic && <p className="mt-3 text-[17px] font-medium">{card.label}</p>}
            <Title text={h.title} />
            <KeyPoints points={h.points} />
            <div className="mt-auto pt-6">
              <p className="text-xl leading-snug font-semibold">{coverageOf(card.subject) ?? sourceAndDate(h)}</p>
              <SourceNote source={h.source} named={mediasOf(card.subject.articles).length > 1} className="mt-1" />
              <OtherView subject={card.subject} />
            </div>
          </div>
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
    case 'question':
      if (flipped) {
        return (
          <Face label={card.label} actions={<FlipAndShare card={card} onFlip={onFlip} back />}>
            <h2 className="mt-3 text-[1.6rem] leading-[1.1] font-extrabold tracking-tight">{unbroken(card.question.text)}</h2>
            <ul className="mt-4 divide-y divide-line">
              {card.question.sides.map((side) => (
                <li key={side.stance} className="py-3 first:pt-0">
                  <h3 className="text-lg leading-snug font-extrabold">{sideTitle(side)}</h3>
                  <p className="mt-1 text-lg leading-[1.38]">{unbroken(side.text)}</p>
                </li>
              ))}
            </ul>
            <section className="mt-1 rounded-2xl bg-surface-2 p-4">
              <h3 className="text-lg font-extrabold">Et toi ?</h3>
              <p className="mt-1 text-lg leading-[1.38]">{unbroken(card.question.you)}</p>
            </section>
            <h3 className="mt-5 text-sm font-extrabold">Sources</h3>
            <ul>
              {card.question.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-sm font-medium underline">
                    {source.name}
                  </a>
                </li>
              ))}
            </ul>
          </Face>
        )
      }
      return (
        <Face label={card.label} actions={<FlipAndShare card={card} onFlip={onFlip} />}>
          <Title text={unbroken(card.question.text)} />
          <p className="mt-5 text-xl leading-snug">Deux réponses opposées au verso. Laquelle est la tienne ?</p>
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

/** Espaces insécables : ni guillemet ni point d'interrogation seul en début de ligne. */
const unbroken = (text: string) => text.replace(/« /g, '«\u00a0').replace(/ ([»?!:;%])/g, '\u00a0$1')

/** Mise en page commune : le texte défile s'il est trop long pour l'écran, les boutons restent en bas. */
function Face({ label, corner, children, actions }: { label: ReactNode; corner?: ReactNode; children: ReactNode; actions: ReactNode }) {
  return (
    <>
      <div className="flex shrink-0 items-center justify-between">
        <div className="text-[17px] font-medium">{label}</div>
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

/**
 * « À retenir » : autant de phrases entières que la carte peut en montrer, deux au plus, ou rien.
 * Une phrase qui ne tient pas passe dans une colonne suivante, hors du cadre : elle n'est jamais coupée.
 * Le premier élément, vide, permet à la première phrase de passer elle aussi hors du cadre.
 */
function KeyPoints({ points = [] }: { points?: readonly string[] }) {
  if (points.length === 0) return null
  return (
    <div className="relative flex-1 overflow-hidden">
      <ul aria-label="À retenir" className="absolute inset-0 flex flex-col flex-wrap content-start">
        <li aria-hidden className="h-px w-full" />
        {points.slice(0, 2).map((point, i) => (
          <li key={point} className={`w-full text-lg leading-snug ${i === 0 ? 'pt-5' : 'mt-2.5 border-t border-line pt-2.5'}`}>
            {i === 0 && (
              <span aria-hidden className="mb-1 block font-extrabold">
                À retenir
              </span>
            )}
            {point}
          </li>
        ))}
      </ul>
    </div>
  )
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

/** Verso d'une news : la fiche du sujet, avec l'intro entière, un repère et les articles des médias. */
function NewsBack({ card, onFlip }: { card: PacketCard & { kind: 'news' }; onFlip: () => void }) {
  const { headline, subject } = card
  const reference = useReference(subject)
  const others = subject.articles.slice(1)

  return (
    <Face
      label={sourceAndDate(headline)}
      corner={
        <span className="-my-2 -mr-2 flex">
          <DismissButton subject={subject} />
          <FavoriteButton headline={headline} />
          <button type="button" onClick={onFlip} aria-label="Revenir au recto" title="Revenir au recto" className="flex size-11 items-center justify-center rounded-xl">
            <Icon name="flip" size={24} />
          </button>
        </span>
      }
      actions={
        <ShareRow card={card}>
          <a href={headline.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, headline.link, headline.topic, dayOf())} className={`${ui.primary} ${bigButton}`}>
            Lire l’article
          </a>
        </ShareRow>
      }
    >
      <h2 className="mt-3 text-[1.6rem] leading-[1.1] font-extrabold tracking-tight">{headline.title}</h2>
      {headline.summary && <p className="mt-3 text-lg leading-[1.38]">{headline.summary}</p>}
      {byline(headline) && <p className="mt-3 text-sm">{byline(headline)}</p>}
      <SourceNote source={headline.source} full className="mt-3" />
      {isOneSided(subject) && <p className="mt-3 font-semibold">Un seul point de vue disponible</p>}
      {reference && (
        <section className="mt-5">
          <h3 className="text-lg font-extrabold">{reference.title}</h3>
          <p className="mt-1 leading-[1.38]">{reference.text}</p>
          <a href={reference.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium underline">
            Lire sur Wikipédia (CC BY-SA)
          </a>
        </section>
      )}
      {others.length > 0 && (
        <section className="mt-5">
          <h3 className="text-lg font-extrabold">{othersTitle(others.length)}</h3>
          <ul className="mt-1 divide-y divide-line">
            {others.map((h) => (
              <li key={h.link}>
                <a href={h.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, h.link, h.topic, dayOf())} className="block py-2.5 leading-snug font-medium hover:underline">
                  {h.title}
                  <span className="mt-0.5 block text-sm font-normal">
                    {sourceAndDate(h)}
                    {h.author && `, par ${h.author}`}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Face>
  )
}
