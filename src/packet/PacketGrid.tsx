import { Link } from 'react-router'
import { TONES, ui } from '../ui/components'
import { summaryOf, type PacketCard } from './cards'

/** « Le reste du paquet » : les autres cartes en petit. En toucher une l'ouvre en grand. */
export function PacketGrid({ cards, onOpen }: { cards: readonly PacketCard[]; onOpen: (card: PacketCard) => void }) {
  const small = cards.filter((c) => c.kind !== 'fact' && c.kind !== 'end')
  const wide = cards.filter((c) => c.kind === 'fact' || c.kind === 'end')
  return (
    <div className="space-y-2.5">
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {small.map((card) => {
          const { title, source } = summaryOf(card)
          return (
            <li key={card.id}>
              <button type="button" onClick={() => onOpen(card)} className={`${tile(card)} flex h-full min-h-52 w-full flex-col justify-between gap-3.5`}>
                <span className="text-sm font-medium">{card.label}</span>
                <span>
                  <span className={`line-clamp-6 leading-[1.1] font-extrabold ${title.length > 70 ? 'text-[1.05rem]' : 'text-[1.3rem]'}`}>{title}</span>
                  <span className="mt-1.5 block text-sm">{source}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-col gap-2.5 md:flex-row">
        {wide.map((card) =>
          card.kind === 'end' ? (
            <section key={card.id} className={`${TONES.ink} flex flex-[3] items-center justify-between gap-4 rounded-[26px] bg-surface p-5`}>
              <h2 className="text-2xl leading-tight font-extrabold">{summaryOf(card).title}</h2>
              <Link to="/jeux" className={`${ui.primary} min-h-13 px-6 text-lg`}>
                Jouer
              </Link>
            </section>
          ) : (
            <button key={card.id} type="button" onClick={() => onOpen(card)} className={`${tile(card)} flex-[2]`}>
              <span className="block text-[1.3rem] font-extrabold">{card.label}</span>
              <span className="mt-1.5 line-clamp-4 text-[17px] leading-[1.35]">{summaryOf(card).title}</span>
            </button>
          ),
        )}
      </div>
    </div>
  )
}

const tile = (card: PacketCard) => `${TONES[card.tone]} rounded-[26px] bg-surface p-[18px] text-left focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none`
