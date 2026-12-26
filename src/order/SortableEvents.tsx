import { useEffect, useRef, useState } from 'react'
import type { HistoricEvent } from '../events/event'
import { Icon } from '../ui/components'
import { hideYears, moveItem } from './puzzle'

/** Écart entre deux lignes, en pixels (classe `gap-1.5`). */
const GAP = 6

interface Drag {
  from: number
  to: number
  offset: number
  /** Hauteur libérée par la ligne tenue, écart compris. */
  room: number
}

interface Props {
  events: readonly HistoricEvent[]
  order: readonly number[]
  onChange: (order: number[]) => void
}

/**
 * Lignes à ranger : la poignée se glisse, ou se touche pour faire descendre la ligne d'une place.
 * Au clavier, les flèches haut et bas déplacent la ligne.
 */
export function SortableEvents({ events, order, onChange }: Props) {
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const handles = useRef(new Map<number, HTMLButtonElement>())
  const start = useRef<{ y: number; from: number } | null>(null)
  const moved = useRef(false)
  /** Instant du dernier geste, traité au lever du doigt : le clic qui le suit parfois est à ignorer. */
  const handledAt = useRef(-Infinity)
  const refocus = useRef<number | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [message, setMessage] = useState('')

  // Le navigateur peut perdre le bouton actif quand sa ligne change de place dans la page.
  useEffect(() => {
    if (refocus.current === null) return
    handles.current.get(refocus.current)?.focus()
    refocus.current = null
  }, [order])

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length || from === to) return
    onChange(moveItem(order, from, to))
    setMessage(`Déplacé en position ${to + 1} sur ${order.length}.`)
  }

  function onMove(y: number) {
    if (!start.current) return
    const { from } = start.current
    const offset = y - start.current.y
    if (!moved.current && Math.abs(offset) < 5) return
    moved.current = true
    setDrag({ from, to: target(rows.current, from, offset), offset, room: (rows.current[from]?.offsetHeight ?? 0) + GAP })
  }

  function release(keep: boolean, at: number) {
    if (!start.current) return
    const { from } = start.current
    start.current = null
    handledAt.current = at
    // Un appui sans glisser compte ici et pas au clic : juste après un glisser, Chrome Android n'envoie pas de clic.
    if (keep && !moved.current) descend(from)
    else if (keep && drag) move(drag.from, drag.to)
    setDrag(null)
  }

  /** Descend d'une place ; la dernière ligne remonte en tête. */
  const descend = (place: number) => move(place, (place + 1) % order.length)

  return (
    <>
      <ol className="flex flex-col gap-1.5">
        {order.map((index, place) => {
          const event = events[index]
          if (!event) return null
          const text = hideYears(event)
          const lifted = drag?.from === place
          return (
            <li
              key={index}
              ref={(el) => {
                rows.current[place] = el
              }}
              style={{ transform: drag ? `translateY(${lifted ? drag.offset : shift(drag, place)}px)` : undefined }}
              className={`tone-white relative flex items-center gap-2 rounded-[18px] bg-surface py-1.5 pr-1.5 pl-4 ${lifted ? 'z-10 shadow-lg' : drag ? 'transition-transform motion-reduce:transition-none' : ''}`}
            >
              <span className="min-w-0 flex-1 py-1 text-[17px] leading-tight font-medium [overflow-wrap:anywhere]">{text}</span>
              <button
                type="button"
                ref={(el) => {
                  if (el) handles.current.set(index, el)
                  else handles.current.delete(index)
                }}
                aria-label={`Déplacer : ${text}`}
                title="Glisse, ou touche pour descendre d’une place"
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  e.currentTarget.setPointerCapture(e.pointerId)
                  moved.current = false
                  start.current = { y: e.clientY, from: place }
                }}
                onPointerMove={(e) => onMove(e.clientY)}
                onPointerUp={(e) => release(true, e.timeStamp)}
                onPointerCancel={(e) => release(false, e.timeStamp)}
                // Clavier et lecteurs d'écran : un clic sans geste juste avant.
                onClick={(e) => {
                  if (e.timeStamp - handledAt.current < 500) return
                  refocus.current = index
                  descend(place)
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
                  e.preventDefault()
                  refocus.current = index
                  move(place, place + (e.key === 'ArrowUp' ? -1 : 1))
                }}
                className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none active:cursor-grabbing"
              >
                <Icon name="drag" size={22} />
              </button>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>
    </>
  )
}

/** Place visée : la ligne tenue dépasse le milieu d'une voisine quand son bord l'atteint. */
function target(rows: readonly (HTMLLIElement | null)[], from: number, offset: number): number {
  const held = rows[from]
  if (!held) return from
  const top = held.offsetTop + offset
  const bottom = top + held.offsetHeight
  let to = from
  rows.forEach((row, i) => {
    if (!row || i === from) return
    const middle = row.offsetTop + row.offsetHeight / 2
    if (i > from && bottom > middle) to = Math.max(to, i)
    if (i < from && top < middle) to = Math.min(to, i)
  })
  return to
}

/** Décalage d'une ligne pour laisser la place à celle qu'on tient. */
function shift({ from, to, room }: Drag, place: number): number {
  if (place > from && place <= to) return -room
  if (place < from && place >= to) return room
  return 0
}
