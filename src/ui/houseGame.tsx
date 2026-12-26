import { useState } from 'react'
import { share } from '../packet/share'
import { Icon, ui } from './components'

/** Morceaux communs aux jeux maison (« Remets dans l'ordre », « Que s'est-il passé ? »). */

interface LevelPickerProps<Id extends string> {
  levels: readonly { id: Id; name: string; done: boolean }[]
  current: Id
  onSelect: (id: Id) => void
}

/** Choix du niveau, avec une coche sur ceux déjà joués. Rien à choisir s'il n'y en a qu'un. */
export function LevelPicker<Id extends string>({ levels, current, onSelect }: LevelPickerProps<Id>) {
  if (levels.length < 2) return null
  return (
    <div role="group" aria-label="Niveau de difficulté" className="mt-4 flex gap-1 rounded-2xl bg-surface-2 p-1">
      {levels.map(({ id, name, done }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === current}
          onClick={() => onSelect(id)}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 font-semibold focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none ${id === current ? 'bg-accent text-on-accent' : ''}`}
        >
          {name}
          {done && (
            <>
              <Icon name="check" size={16} />
              <span className="sr-only">, joué</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <p className="mt-3">Impossible de charger les événements du jour. Vérifie ta connexion.</p>
      <button type="button" className={`mt-3 ${ui.primary}`} onClick={onRetry}>
        Réessayer
      </button>
    </>
  )
}

/** Bouton « Envoyer mon résultat » : partage du téléphone, ou copie sur PC. */
export function ShareResult({ text }: { text: string }) {
  const [message, setMessage] = useState('')

  async function send() {
    const outcome = await share({ text })
    setMessage(outcome === 'copied' ? 'Copié : colle-le dans un message à ton ami.' : outcome === 'failed' ? 'Le partage n’a pas marché sur ce navigateur.' : '')
  }

  return (
    <>
      <button type="button" className={`mt-3 min-h-13 w-full text-lg ${ui.primary}`} onClick={() => void send()}>
        <Icon name="send" size={20} />
        Envoyer mon résultat
      </button>
      <p role="status" className="text-sm font-medium not-empty:mt-2">
        {message}
      </p>
    </>
  )
}

export function WikipediaCredit() {
  return (
    <p className="mt-2 text-sm">
      Textes de Wikipédia, années cachées pendant la partie,{' '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer" className="underline">
        licence CC BY-SA 4.0
      </a>
      .
    </p>
  )
}
