import type { Day } from '../lib/days'
import { useTodayCard } from '../settings/settings'
import { Card, ui } from '../ui/components'
import { FACTS } from './facts'
import { pickOfDay } from './pick'
import { QUOTES } from './quotes'

/** Cartes du jour : une citation et un geste utile, écrits et sourcés dans l'app. */
export function TodayCard({ today }: { today: Day }) {
  const shown = useTodayCard()
  if (!shown) return null
  const quote = shown.quote ? pickOfDay(QUOTES, today) : undefined
  const fact = shown.fact ? pickOfDay(FACTS, today) : undefined

  return (
    <>
      {quote && (
        <Card tone="orange">
          <h2 className="font-medium">Pour passer la journée</h2>
          <figure className="mt-2">
            <blockquote className="text-2xl leading-tight font-bold">« {quote.text} »</blockquote>
            <figcaption className="mt-3 text-sm">
              {quote.author}, <cite>{quote.work}</cite>
              {quote.translation && ` (${quote.translation})`}. <SourceLink url={quote.url} label="Source" />
            </figcaption>
          </figure>
        </Card>
      )}
      {fact && (
        <Card tone="lime">
          <h2 className="text-2xl font-extrabold tracking-tight">Le geste utile</h2>
          <p className="mt-1 text-lg leading-snug">{fact.text}</p>
          <p className="mt-2 text-sm">
            Source : <SourceLink url={fact.url} label={fact.source} />
          </p>
        </Card>
      )}
    </>
  )
}

function SourceLink({ url, label }: { url: string; label: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`${ui.link} underline`}>
      {label}
    </a>
  )
}
