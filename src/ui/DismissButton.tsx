import type { Subject } from '../news/subjects'
import { Icon } from './components'
import { useDismiss } from './dismissContext'

/** « Ça ne me plaît pas », en icône : le pouce vers le bas des cartes. */
export function DismissButton({ subject }: { subject: Subject }) {
  const dismiss = useDismiss()
  return (
    <button type="button" onClick={() => dismiss(subject)} aria-label="Ça ne me plaît pas" title="Ça ne me plaît pas" className="flex size-11 shrink-0 items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none">
      <Icon name="dislike" size={24} />
    </button>
  )
}
