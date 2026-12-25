import { useState } from 'react'
import { CATALOG, type Game } from '../games/catalog'
import { EXTRA_CATALOG } from '../games/extras'
import { gameSchema, newGameId } from '../settings/settings'
import { Card, GameMark, Icon, ui } from './components'

const iconButton = 'flex size-11 items-center justify-center rounded-xl text-fg hover:bg-surface-2 disabled:text-muted disabled:hover:bg-transparent'
/** Tous les jeux connus de l'app : un jeu perso ne reprend jamais un de leurs identifiants. */
const ALL_CATALOGS: readonly Game[] = [...CATALOG, ...EXTRA_CATALOG.free, ...EXTRA_CATALOG.multi]
const catalogIds = new Set(ALL_CATALOGS.map((g) => g.id))

interface GamesEditorProps {
  games: Game[]
  catalog: readonly Game[]
  /** Jeux remis par « Revenir aux jeux de départ ». */
  defaults: readonly Game[]
  onSave: (games: Game[]) => void
  note?: string
}

/**
 * Liste des jeux de l'onglet affiché (ouverte par « Modifier » sur la page Jeux) : ordre et retrait,
 * catalogue à cocher, ajout d'un jeu perso.
 */
export function GamesEditor({ games, catalog, defaults, onSave: save, note }: GamesEditorProps) {

  const move = (i: number, delta: number) => {
    const next = [...games]
    const [item] = next.splice(i, 1)
    if (item) next.splice(i + delta, 0, item)
    save(next)
  }
  const chosen = new Set(games.map((g) => g.id))
  const toggle = (game: Game) => save(chosen.has(game.id) ? games.filter((g) => g.id !== game.id) : [...games, game])

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-1 font-bold">Ma liste</h2>
        <p className="mb-2 text-sm text-muted">{games.length === 0 ? 'Aucun jeu : coche-en dans le catalogue.' : 'L’ordre d’affichage.'}</p>
        <ul className="divide-y divide-line">
          {games.map((game, i) => (
            <li key={game.id} className="flex items-center gap-2 py-2">
              <GameMark name={game.name} index={i} />
              <span className="min-w-0 flex-1 truncate font-bold">{game.name}</span>
              <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Monter ${game.name}`}>
                <Icon name="up" />
              </button>
              <button type="button" className={iconButton} disabled={i === games.length - 1} onClick={() => move(i, 1)} aria-label={`Descendre ${game.name}`}>
                <Icon name="down" />
              </button>
              <button type="button" className={iconButton} onClick={() => toggle(game)} aria-label={`Retirer ${game.name}`}>
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">Catalogue</h2>
        <p className="mb-2 text-sm text-muted">Coche les jeux à afficher. Chacun s’ouvre sur son site.</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {catalog.map((game) => (
            <li key={game.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                <input type="checkbox" checked={chosen.has(game.id)} onChange={() => toggle(game)} className="size-5 shrink-0 accent-[var(--accent)]" />
                <span className="min-w-0">
                  <span className="block font-bold">{game.name}</span>
                  <span className="block text-xs text-muted">{game.kind}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className={`mt-3 ${ui.link}`} onClick={() => save([...defaults])}>
          Revenir aux {defaults.length} jeux de départ
        </button>
      </Card>

      <CustomGameForm games={games} onAdd={(game) => save([...games, game])} />
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  )
}

function CustomGameForm({ games, onAdd }: { games: Game[]; onAdd: (game: Game) => void }) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string>()
  const custom = games.filter((g) => !catalogIds.has(g.id)).length

  function add() {
    const candidate: Game = { id: newGameId(name, [...ALL_CATALOGS, ...games]), name, kind: '', url: url.trim() }
    const parsed = gameSchema.safeParse(candidate)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    onAdd(parsed.data)
    setName('')
    setUrl('')
    setError(undefined)
  }

  return (
    <Card>
      <h2 className="mb-1 font-bold">Ajouter un jeu perso</h2>
      <p className="mb-2 text-sm text-muted">
        Un jeu absent du catalogue : son nom et le lien de son site.{custom > 0 && ` ${custom} jeu${custom > 1 ? 'x' : ''} perso dans ta liste.`}
      </p>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault()
          add()
        }}
      >
        <input className={ui.input} placeholder="Nom" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nom du jeu" />
        <input className={ui.input} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" aria-label="Adresse du jeu" />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button type="submit" className={ui.primary}>
          Ajouter
        </button>
      </form>
    </Card>
  )
}
