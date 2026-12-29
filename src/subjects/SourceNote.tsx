import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { mediaOf } from '../news/sources'
import { markRead } from '../news/store'
import { otherView, type Subject } from '../news/subjects'
import { presentation } from './text'

/** Qui parle : une ligne sur le média, avec un rappel s'il défend un point de vue (`full`, dans les fiches). `named` ajoute son nom, `own` signale un flux ajouté par l'utilisateur. */
export function SourceNote({ source, own = false, named = false, full = false, className = '' }: { source: string; own?: boolean; named?: boolean; full?: boolean; className?: string }) {
  const text = presentation(source, named, own)
  if (!text) return null
  return (
    <p className={`text-sm ${className}`}>
      {text}
      {full && mediaOf(source)?.engaged && '. C’est son point de vue : à comprendre, pas à prendre tel quel.'}
    </p>
  )
}

/** Lien vers l'article d'un autre média sur le même sujet, s'il y en a un. */
export function OtherView({ subject, className = '' }: { subject: Subject; className?: string }) {
  const other = otherView(subject)
  if (!other) return null
  return (
    <a
      href={other.link}
      target="_blank"
      rel="noopener noreferrer"
      title={other.title}
      onClick={() => void markRead(db, other.link, other.topic, dayOf())}
      className={`inline-flex min-h-11 items-center self-start font-semibold underline focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none ${className}`}
    >
      Autre point de vue : {other.source}
    </a>
  )
}
