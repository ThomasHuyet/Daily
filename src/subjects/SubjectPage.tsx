import { useEffect, useState } from 'react'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { markRead } from '../news/store'
import { isOneSided, type Subject } from '../news/subjects'
import { useReference } from '../news/useSubjects'
import { titleSize } from '../packet/cards'
import { share } from '../packet/share'
import { TONES, Icon, ui } from '../ui/components'
import { useDismiss } from '../ui/dismissContext'
import { FavoriteButton } from '../ui/FavoriteButton'
import { OtherView, SourceNote } from './SourceNote'
import { articlesTitle, byline, countAndDates, sourceAndDate } from './text'

const section = 'rounded-[30px] bg-surface p-[22px]'
const wide = 'min-h-14 w-full rounded-[20px] text-lg'

/** Fiche d'un sujet : l'essentiel, un repère, puis les articles de chaque média. */
export function SubjectPage({ subject, onBack }: { subject: Subject; onBack: () => void }) {
  const { lead, articles } = subject
  const reference = useReference(subject)
  const dismiss = useDismiss()
  const [message, setMessage] = useState('')
  useEffect(() => {
    // Accolades : les navigateurs récents renvoient une promesse, que React prendrait pour un nettoyage.
    void window.scrollTo(0, 0)
  }, [])

  async function send() {
    const outcome = await share({ text: `${lead.title} (${lead.source})`, url: lead.link })
    setMessage(outcome === 'copied' ? 'Copié : colle-le dans un message à ton ami.' : outcome === 'failed' ? 'Le partage n’a pas marché sur ce navigateur.' : '')
  }

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5">
        <div className="-mx-2.5 -mt-1 flex justify-between">
          <button type="button" onClick={onBack} aria-label="Retour aux sujets" title="Retour aux sujets" className="flex size-11 items-center justify-center rounded-xl hover:bg-surface">
            <Icon name="back" size={24} />
          </button>
          <FavoriteButton headline={lead} />
        </div>
        <h1 className={`mt-1.5 font-extrabold tracking-tight text-pretty [overflow-wrap:anywhere] ${titleSize(Math.max(lead.title.length, 56))}`}>{lead.title}</h1>
        <p className="mt-2.5">{countAndDates(subject)}</p>
        {isOneSided(subject) && <p className="mt-1 font-semibold">Un seul point de vue disponible</p>}
        <OtherView subject={subject} />
      </header>
      <div className="space-y-2.5">
        {lead.summary && (
          <section className={`${TONES.yellow} ${section}`}>
            <h2 className="font-medium">En bref</h2>
            <p className="mt-2.5 text-[23px] leading-[1.22] font-semibold">{`«\u00a0${lead.summary}\u00a0»`}</p>
            {byline(lead) && <p className="mt-2.5 text-sm">{byline(lead)}</p>}
            <SourceNote source={lead.source} own={lead.own} named full className="mt-2.5" />
          </section>
        )}
        {reference && (
          <section className={`${TONES.sky} ${section} pb-3`}>
            <h2 className="text-[22px] font-extrabold">{reference.title}</h2>
            <p className="mt-1.5 text-[17px] leading-[1.38]">{reference.text}</p>
            <a href={reference.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium underline">
              Lire sur Wikipédia (CC BY-SA)
            </a>
          </section>
        )}
        <section className={`${section} pb-2`}>
          <h2 className="mb-3.5 text-[22px] font-extrabold">{articlesTitle(articles.length)}</h2>
          <ul>
            {articles.map((a) => (
              <li key={a.link} className="border-t border-line">
                <a
                  href={a.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void markRead(db, a.link, a.topic, dayOf())}
                  className="group block rounded-lg py-4 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
                >
                  <span className="text-[13px] text-muted">
                    {sourceAndDate(a)}
                    {a.read && ', lu'}
                  </span>
                  <h3 className="mt-1.5 text-[19px] leading-tight font-semibold group-hover:underline">{a.title}</h3>
                  {byline(a) && <p className="mt-1 text-[13px] text-muted">{byline(a)}</p>}
                  {a !== lead && a.summary && <p className="mt-1.5 text-[15px] leading-[1.45]">{a.summary}</p>}
                </a>
              </li>
            ))}
          </ul>
        </section>
        <p role="status" className="font-medium">
          {message}
        </p>
        <button type="button" onClick={() => void send()} className={`${ui.primary} ${wide}`}>
          <Icon name="send" />
          Envoyer ce sujet à un ami
        </button>
        <a href={lead.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, lead.link, lead.topic, dayOf())} className={`${ui.onPage} ${wide}`}>
          {articles.length > 1 ? 'Lire un article en entier' : 'Lire l’article en entier'}
        </a>
        <button
          type="button"
          onClick={() => {
            dismiss(subject)
            onBack()
          }}
          className={`${ui.onPage} ${wide}`}
        >
          <Icon name="dislike" />
          Ça ne me plaît pas
        </button>
      </div>
    </div>
  )
}
