import { useState } from 'react'
import { db } from '../games/db'
import { isActive, tally, useDismissed, type DismissedItem, type Tally } from '../news/dismissed'
import { useReading } from '../news/ownFeeds'
import { TOPICS } from '../news/sources'
import { restore } from '../packet/dismiss'
import { useFavorites } from '../settings/settings'
import { Card, ui } from './components'

const SHOWN = 3
const topicName = (id: string) => TOPICS.find((t) => t.id === id)?.name ?? 'Autre'

function effectOf(item: DismissedItem): string {
  if (item.reason === 'media') return `${item.source}, média retiré de tes sources`
  return `${item.source}, ${item.reason === 'sujet' ? 'actualité masquée 31 jours' : 'carte masquée'}`
}

/** Page Moi : « Ce que j'ai écarté », avec un bouton pour chaque carte, puis le bilan par thème et par média. */
export function DismissedCard() {
  const items = useDismissed()
  const favorites = useFavorites()
  const reading = useReading()
  const [all, setAll] = useState(false)
  if (!items || !favorites || !reading) return null

  // Passé 31 jours, une carte n'est plus masquée ; un média, lui, reste retiré.
  const current = items.filter((d) => isActive(d) || (d.reason === 'media' && !reading.sources.includes(d.source)))

  return (
    <>
      <Card>
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight">Ce que j’ai écarté</h2>
          {current.length > SHOWN && (
            <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className={`${ui.link} min-h-11 shrink-0`}>
              {all ? 'Réduire' : `Voir les ${current.length}`}
            </button>
          )}
        </div>
        {current.length === 0 ? (
          <p className="mt-1 text-muted">Touche le pouce vers le bas d’une carte de news pour l’écarter. Tu pourras la remettre ici.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {(all ? current : current.slice(0, SHOWN)).map((item) => (
              <li key={item.link} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="line-clamp-2 font-semibold">{item.title}</p>
                  <p className="text-sm text-muted">{effectOf(item)}</p>
                </div>
                <button type="button" onClick={() => void restore(db, item.link)} aria-label={`Remettre « ${item.title} »`} className={`${ui.secondary} shrink-0`}>
                  Remettre
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {items.length + favorites.length > 0 && (
        <Card>
          <h2 className="text-2xl font-extrabold tracking-tight">Ton bilan des news</h2>
          <p className="mt-1 text-muted">Gardées : les cartes en favori. Écartées : celles au pouce vers le bas.</p>
          <TallyTable caption="Thème" rows={tally(favorites, items, 'topic').map((r) => ({ ...r, name: topicName(r.name) }))} />
          <TallyTable caption="Média" rows={tally(favorites, items, 'source')} />
        </Card>
      )}
    </>
  )
}

function TallyTable({ caption, rows }: { caption: string; rows: readonly Tally[] }) {
  if (rows.length === 0) return null
  return (
    <table className="mt-4 w-full">
      <thead>
        <tr className="text-sm text-muted">
          <th scope="col" className="pb-1 text-left font-medium">
            {caption}
          </th>
          <th scope="col" className="w-20 pb-1 text-right font-medium">
            Gardées
          </th>
          <th scope="col" className="w-20 pb-1 text-right font-medium">
            Écartées
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => (
          <tr key={r.name}>
            <th scope="row" className="py-2 text-left font-semibold">
              {r.name}
            </th>
            <td className="text-right tabular-nums">{r.kept}</td>
            <td className="text-right tabular-nums">{r.dismissed}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
