import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { db } from '../games/db'
import type { Subject } from '../news/subjects'
import { dismiss, explain, restore, type Dismissal } from '../packet/dismiss'
import { Icon, TONES, ui } from './components'
import { DismissContext } from './dismissContext'

interface Open extends Dismissal {
  /** Page où la carte a été écartée : le panneau se ferme quand on la quitte. */
  path: string
  /** Ce qui vient d'être fait, une fois la raison donnée. */
  done?: string
  /** Le message se referme seul, sauf s'il porte un avertissement. */
  brief?: boolean
}

const BRIEF_MS = 8000
const choice = `${ui.primary} min-h-14 min-w-0 flex-1 rounded-2xl`

/** Fournit « Ça ne me plaît pas » à toute l'app, et le panneau qui demande la raison ou propose d'annuler. */
export function DismissProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState<Open | null>(null)
  const panel = useRef<HTMLElement>(null)
  const shown = open?.path === pathname ? open : null

  const start = useCallback(
    (subject: Subject) => {
      void dismiss(db, subject).then((dismissal) => setOpen({ ...dismissal, path: pathname }))
    },
    [pathname],
  )

  // Le bouton touché disparaît avec sa carte : le clavier et le lecteur d'écran passent au panneau.
  const link = shown?.item.link
  useEffect(() => {
    if (link) panel.current?.focus({ preventScroll: true })
  }, [link])

  // Ensuite, « Remettre » reste possible depuis la page Moi.
  useEffect(() => {
    if (!open?.brief) return
    const timer = setTimeout(() => setOpen(null), BRIEF_MS)
    return () => clearTimeout(timer)
  }, [open])

  async function answer(current: Open, reason: 'sujet' | 'media') {
    const orphans = await explain(db, current.item, reason)
    const { source } = current.item
    const warning = orphans.length > 0 ? ` Attention, c’était ta seule source pour ${orphans.join(', ')}.` : ''
    setOpen({ ...current, brief: orphans.length === 0, done: reason === 'sujet' ? 'Cette actualité est masquée pendant 31 jours.' : `${source} est retiré de tes sources.${warning}` })
    panel.current?.focus({ preventScroll: true })
  }

  async function undo(current: Open) {
    await restore(db, current.item.link, current.packet)
    setOpen(null)
  }

  return (
    <DismissContext value={start}>
      {children}
      {shown && (
        <section
          ref={panel}
          tabIndex={-1}
          aria-label="Carte écartée"
          className={`${TONES.ink} fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[26px] bg-surface p-4 shadow-lg outline-none sm:bottom-6`}
        >
          <div className="flex items-start justify-between gap-3">
            <p role="status" className="pt-1.5 text-lg leading-snug font-bold">
              {shown.done ?? 'Carte écartée. Qu’est-ce qui ne te plaît pas ?'}
            </p>
            <button type="button" onClick={() => setOpen(null)} aria-label="Fermer" title="Fermer" className="-mt-1 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-xl">
              <Icon name="close" />
            </button>
          </div>
          {!shown.done && (
            <div className="mt-2.5 flex gap-2">
              <button type="button" onClick={() => void answer(shown, 'sujet')} className={choice}>
                Ce sujet
              </button>
              <button type="button" onClick={() => void answer(shown, 'media')} className={`${choice} flex-col gap-0 leading-tight`}>
                Ce média
                <span className="text-xs font-medium">{shown.item.source}</span>
              </button>
            </div>
          )}
          <button type="button" onClick={() => void undo(shown)} className="mt-1 inline-flex min-h-11 items-center font-semibold underline">
            Annuler
          </button>
        </section>
      )}
    </DismissContext>
  )
}
