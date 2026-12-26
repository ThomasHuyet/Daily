import { useState } from 'react'
import type { Game } from '../games/catalog'
import { Icon, ui } from '../ui/components'
import { openGames, openLabel } from './dailys'

/**
 * Ouvre tous les jeux restants en un appui.
 *
 * Le bouton est un vrai lien vers le premier jeu : ce lien s'ouvre même quand le navigateur ou une
 * extension refuse les onglets ouverts par un script. Les autres jeux passent par un script, donc
 * seulement si les pop-ups sont autorisées.
 */
export function OpenGamesButton({ remaining, total, onOpened }: { remaining: readonly Game[]; total: number; onOpened: (game: Game) => void }) {
  const [blocked, setBlocked] = useState(false)
  const [first, ...others] = remaining
  if (!first) return null

  function openAll(game: Game) {
    onOpened(game)
    // Après le lien : ouverts avant lui, les autres jeux consommeraient l'unique onglet permis par appui.
    setTimeout(() => {
      const opened = openGames(others)
      setBlocked(opened.length < others.length)
      opened.forEach(onOpened)
    }, 0)
  }

  return (
    <>
      <a
        href={first.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => openAll(first)}
        // Le clic molette n'ouvre que le lien, donc le premier jeu.
        onAuxClick={(event) => {
          if (event.button === 1) onOpened(first)
        }}
        className={`mt-4 w-full ${ui.primary}`}
      >
        {openLabel(remaining.length, total)}
        <Icon name="arrow" size={18} />
      </a>
      {blocked && (
        <p role="status" className="mt-3 text-sm text-fg-soft">
          Ton navigateur ou une extension bloque l’ouverture de plusieurs onglets. Appuie encore pour ouvrir le jeu suivant. Pour tout ouvrir d’un coup, autorise les pop-ups pour Picore : icône au bout de la barre d’adresse, ou réglages de ton bloqueur.
        </p>
      )}
    </>
  )
}
