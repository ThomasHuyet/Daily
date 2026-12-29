import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { markFlipped } from '../question/store'
import { TONES } from '../ui/components'
import { CardFace } from './CardFace'
import type { PacketCard } from './cards'

/** Distance du doigt, en pixels, à partir de laquelle on change de carte. */
const SWIPE = 70

interface DeckProps {
  cards: readonly PacketCard[]
  index: number
  onMove: (index: number) => void
}

/** La pile : la carte ouverte devant, le bord des deux suivantes dessous, la précédente sortie à gauche. */
export function Deck({ cards, index, onMove }: DeckProps) {
  const [flipped, setFlipped] = useState<string | null>(null)
  const [drag, setDrag] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const active = useRef<HTMLElement>(null)

  const move = (next: number) => {
    if (next < 0 || next >= cards.length) return
    setFlipped(null)
    onMove(next)
  }

  // Flèches du clavier : même effet que glisser.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key === 'ArrowRight') move(index + 1)
      if (event.key === 'ArrowLeft') move(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function release(dx: number) {
    start.current = null
    setDrag(0)
    if (dx <= -SWIPE) move(index + 1)
    if (dx >= SWIPE) move(index - 1)
  }

  return (
    <div className="relative h-[calc(100dvh-14rem)] max-h-[38.75rem] min-h-[26rem] lg:h-[calc(100dvh-10rem)] lg:max-h-[41.5rem]">
      {cards.map((card, i) => {
        const depth = i - index
        if (depth < -1 || depth > 2) return null
        const isActive = depth === 0
        const isFlipped = isActive && flipped === card.id
        return (
          <article
            key={card.id}
            ref={isActive ? active : undefined}
            tabIndex={-1}
            inert={!isActive}
            aria-label={card.label}
            onTouchStart={(e) => {
              const t = e.touches[0]
              start.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
            }}
            onTouchMove={(e) => {
              const t = e.touches[0]
              if (!t || !start.current) return
              const dx = t.clientX - start.current.x
              // Geste surtout vertical : c'est un défilement du texte, on laisse faire.
              if (drag === 0 && Math.abs(t.clientY - start.current.y) > Math.abs(dx)) return
              if (drag !== 0 || Math.abs(dx) > 8) setDrag(dx)
            }}
            onTouchEnd={() => release(drag)}
            onTouchCancel={() => release(0)}
            style={cardStyle(depth, isActive ? drag : 0, index === 0)}
            className={`absolute inset-x-0 top-0 bottom-7 touch-pan-y rounded-[34px] bg-surface outline-none motion-reduce:transition-none ${TONES[card.tone]} ${isActive && drag !== 0 ? '' : 'transition-transform duration-300 ease-out'}`}
          >
            {/* La clé relance l'animation de retournement. */}
            <div key={isFlipped ? 'verso' : 'recto'} className={`flex h-full flex-col rounded-[34px] bg-surface px-[22px] pt-6 pb-5 ${isActive && flipped !== null ? 'flip' : ''}`}>
              <CardFace
                card={card}
                flipped={isFlipped}
                onFlip={() => {
                  if (card.kind === 'question' && !isFlipped) void markFlipped(db, dayOf())
                  setFlipped(isFlipped ? '' : card.id)
                  // Le bouton touché disparaît avec sa face : le clavier et le lecteur d'écran restent sur la carte.
                  active.current?.focus({ preventScroll: true })
                }}
              />
            </div>
          </article>
        )
      })}
    </div>
  )
}

/** Place d'une carte dans la pile. */
function cardStyle(depth: number, drag: number, first: boolean): CSSProperties {
  if (depth < 0) return { transform: 'translateX(-120%) rotate(-8deg)', zIndex: 30 }
  if (depth === 0) {
    // Vers la droite, la carte résiste : c'est la précédente qui revient par-dessus.
    const x = drag < 0 ? drag : drag * (first ? 0.1 : 0.3)
    return { transform: `translateX(${x}px) rotate(${x / 40}deg)`, zIndex: 20 }
  }
  return { transform: `translateY(${depth * 14}px) scaleX(${1 - depth * 0.078})`, transformOrigin: 'bottom center', zIndex: 20 - depth }
}
