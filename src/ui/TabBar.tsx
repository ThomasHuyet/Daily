import { useEffect, useRef } from 'react'

export interface Tab {
  id: string
  name: string
  /** Nombre de titres non lus : un point s'affiche s'il y en a. */
  unread?: number
}

interface TabBarProps {
  label: string
  /** Identifiant du panneau que les onglets changent (accessibilité). */
  panelId: string
  tabs: readonly Tab[]
  current?: string
  onSelect: (id: string) => void
}

/** Barre d'onglets des pages Jeux et News. */
export function TabBar({ label, panelId, tabs, current, onSelect }: TabBarProps) {
  const bar = useRef<HTMLDivElement>(null)
  // L'onglet ouvert reste visible dans la barre, même s'il est loin à droite.
  useEffect(() => {
    const active = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const container = bar.current
    if (active && container) container.scrollTo({ left: active.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' })
  }, [current])
  return (
    <div ref={bar} role="tablist" aria-label={label} className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {tabs.map((tab) => {
        const active = tab.id === current
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId}
            onClick={() => onSelect(tab.id)}
            className={`relative min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${active ? 'bg-accent text-on-accent' : 'bg-surface-2 text-fg hover:bg-line'}`}
          >
            {tab.name}
            {tab.unread !== undefined && tab.unread > 0 && (
              <span className={`ml-2 inline-block size-2 rounded-full align-middle ${active ? 'bg-on-accent' : 'bg-mint'}`} aria-label={`${tab.unread} non lus`} />
            )}
          </button>
        )
      })}
    </div>
  )
}
