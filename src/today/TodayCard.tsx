import type { Day } from '../lib/days'
import { useTodayCard } from '../settings/settings'
import { Card, ui } from '../ui/components'
import { FACTS } from './facts'
import { pickOfDay } from './pick'
import { QUOTES } from './quotes'

/** Carte « Aujourd'hui » : une citation et un fait scientifique, écrits et sourcés dans l'app. */
export function TodayCard({ today }: { today: Day }) {
  const shown = useTodayCard()
  if (!shown) return null
  const quote = shown.quote ? pickOfDay(QUOTES, today) : undefined
  const fact = shown.fact ? pickOfDay(FACTS, today) : undefined
  if (!quote && !fact) return null

  return (
    <Card>
      <h2 className="text-lg font-bold">Aujourd’hui</h2>
      {quote && (
        <figure className="mt-3">
          <blockquote className="leading-relaxed font-medium">« {quote.text} »</blockquote>
          <figcaption className="mt-1 text-sm text-muted">
            {quote.author}, <cite>{quote.work}</cite>
            {quote.translation && ` (${quote.translation})`} · <SourceLink url={quote.url} label="Source" />
          </figcaption>
        </figure>
      )}
      {fact && (
        <div className={quote ? 'mt-4 border-t border-line pt-4' : 'mt-3'}>
          <h3 className="text-sm font-bold text-muted">Fait scientifique</h3>
          <p className="mt-1 leading-relaxed">{fact.text}</p>
          <p className="mt-1 text-sm text-muted">
            Source : <SourceLink url={fact.url} label={fact.source} />
          </p>
        </div>
      )}
    </Card>
  )
}

function SourceLink({ url, label }: { url: string; label: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={ui.link}>
      {label}
    </a>
  )
}
