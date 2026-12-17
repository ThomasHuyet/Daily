import { useState } from 'react'
import type { Game } from '../games/catalog'
import { DEFAULT_GAMES } from '../games/catalog'
import { db } from '../games/db'
import { gameSchema, newGameId, saveGames, useGames } from '../settings/settings'
import { Card, GameMark, Icon, ui } from './components'

const iconButton = 'flex size-11 items-center justify-center rounded-xl text-fg hover:bg-surface-2 disabled:text-muted disabled:hover:bg-transparent'

/** Liste des jeux modifiable : ordre, retrait, ajout d'un jeu perso. Ouverte par « Modifier » sur la page Jeux. */
export function GamesEditor() {
  const games = useGames()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string>()
  if (!games) return null

  const move = (i: number, delta: number) => {
    const next = [...games]
    const [item] = next.splice(i, 1)
    if (item) next.splice(i + delta, 0, item)
    void saveGames(db, next)
  }

  async function add() {
    const candidate: Game = { id: newGameId(name, games ?? []), name, kind: '', url: url.trim() }
    const parsed = gameSchema.safeParse(candidate)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    await saveGames(db, [...(games ?? []), parsed.data])
    setName('')
    setUrl('')
    setError(undefined)
  }

  return (
    <Card>
      <ul className="divide-y divide-line">
        {games.map((game, i) => (
          <li key={game.id} className="flex items-center gap-3 py-2">
            <GameMark name={game.name} index={i} />
            <span className="min-w-0 flex-1 truncate font-bold">{game.name}</span>
            <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Monter ${game.name}`}>
              <Icon name="up" />
            </button>
            <button type="button" className={iconButton} disabled={i === games.length - 1} onClick={() => move(i, 1)} aria-label={`Descendre ${game.name}`}>
              <Icon name="down" />
            </button>
            <button type="button" className="min-h-11 px-2 text-sm text-muted hover:text-danger" onClick={() => void saveGames(db, games.filter((g) => g.id !== game.id))}>
              Retirer
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3 space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
      >
        <p className="text-sm text-fg-soft">Ajouter un jeu (lien vers son site officiel)</p>
        <input className={ui.input} placeholder="Nom" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nom du jeu" />
        <input className={ui.input} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" aria-label="Adresse du jeu" />
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={ui.primary}>
            Ajouter
          </button>
          <button type="button" className={ui.link} onClick={() => void saveGames(db, [...DEFAULT_GAMES])}>
            Revenir à la liste par défaut
          </button>
        </div>
      </form>
      <p className="mt-2 text-xs text-muted">Retirer un jeu garde son historique : il revient avec ses stats si tu le rajoutes avec le même nom.</p>
    </Card>
  )
}
