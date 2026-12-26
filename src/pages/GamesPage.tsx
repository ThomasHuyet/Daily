import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { CATALOG, DEFAULT_GAMES, type Game } from '../games/catalog'
import { db, type Play } from '../games/db'
import { DEFAULT_EXTRAS, EXTRA_CATALOG, type ExtraCategory } from '../games/extras'
import { markPlayed, saveResult, sortGames, unmarkPlayed } from '../games/plays'
import { MAX_RESULT_LENGTH } from '../games/result'
import { streaks } from '../games/stats'
import { GuessCard } from '../guess/GuessCard'
import { GUESS_GAME, guessPlays } from '../guess/puzzle'
import { DailysCard } from '../home/DailysCard'
import { useToday } from '../lib/useToday'
import { OrderCard } from '../order/OrderCard'
import { ORDER_GAME, orderPlays } from '../order/levels'
import { saveExtraGames, saveGames, useExtraGames, useGames } from '../settings/settings'
import { GamesEditor } from '../ui/GamesEditor'
import { TabBar } from '../ui/TabBar'
import { Card, GameMark, Icon, PageTitle, Streak, ui } from '../ui/components'

const TABS = [
  { id: 'du-jour', name: 'Du jour' },
  { id: 'a-volonte', name: 'À volonté' },
  { id: 'a-plusieurs', name: 'À plusieurs' },
] as const

/** Page Jeux : les jeux du jour, puis ceux sans rendez-vous quotidien, seul ou à plusieurs. */
export function GamesPage() {
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const current = TABS.find((t) => t.id === params.get('onglet'))?.id ?? 'du-jour'
  const page = {
    tabs: <TabBar label="Catégories de jeux" panelId="panneau-jeux" tabs={TABS} current={current} onSelect={(id) => setParams({ onglet: id }, { replace: true })} />,
    editing,
    onToggleEditing: () => setEditing(!editing),
  }
  if (current === 'a-volonte') return <ExtraGames key="free" category="free" page={page} />
  if (current === 'a-plusieurs') return <ExtraGames key="multi" category="multi" page={page} />
  return <DailyGames page={page} />
}

interface PageState {
  tabs: ReactNode
  editing: boolean
  onToggleEditing: () => void
}

/** Titre, bouton « Modifier », onglets, puis le contenu de l'onglet. */
function GamesLayout({ page, subtitle, children }: { page: PageState; subtitle: string; children: ReactNode }) {
  return (
    <>
      <PageTitle
        subtitle={page.editing ? 'Ta liste de jeux' : subtitle}
        action={
          <button type="button" className={ui.onPage} onClick={page.onToggleEditing} aria-pressed={page.editing}>
            <Icon name={page.editing ? 'check' : 'edit'} size={18} />
            {page.editing ? 'Terminé' : 'Modifier'}
          </button>
        }
      >
        Jeux
      </PageTitle>
      {page.tabs}
      <div role="tabpanel" id="panneau-jeux">
        {children}
      </div>
    </>
  )
}

function DailyGames({ page }: { page: PageState }) {
  const today = useToday()
  const plays = useLiveQuery(() => db.plays.toArray(), [])
  const list = useGames()
  if (!plays || !list) return null

  const todayPlays = plays.filter((p) => p.day === today)
  const byGame = new Map(todayPlays.map((play) => [play.gameId, play]))
  const games = sortGames(list, todayPlays)
  const done = list.filter((g) => byGame.has(g.id)).length
  const streakOf = (id: string, all: readonly Play[] = plays) => streaks(all.filter((p) => p.gameId === id).map((p) => p.day), today).current

  return (
    <GamesLayout page={page} subtitle={`${done} sur ${list.length} faits aujourd’hui`}>
      {page.editing ? (
        <GamesEditor
          games={list}
          catalog={CATALOG}
          defaults={DEFAULT_GAMES}
          onSave={(next) => void saveGames(db, next)}
          note="Retirer un jeu garde son historique : il revient avec ses stats si tu le recoches."
        />
      ) : (
        <>
          {/* Les clés repartent de cartes neuves à minuit. */}
          <div className="mb-3 space-y-3">
            <OrderCard key={today} today={today} streak={streakOf(ORDER_GAME.id, orderPlays(plays))} />
            <GuessCard key={`${today}-date`} today={today} streak={streakOf(GUESS_GAME.id, guessPlays(plays))} />
            <DailysCard today={today} games={list} plays={plays} />
          </div>
          <ul className="space-y-2">
            {games.map((game) => (
              <li key={game.id}>
                <GameCard game={game} index={list.indexOf(game)} play={byGame.get(game.id)} streak={streakOf(game.id)} today={today} />
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">
            Chaque jeu s’ouvre sur son site officiel. Clic par erreur : appui long (clic droit sur PC) ou « Pas joué ».
          </p>
        </>
      )}
    </GamesLayout>
  )
}

const EXTRA_TEXTS: Record<ExtraCategory, { subtitle: string; note: string }> = {
  free: { subtitle: 'Quand tu veux', note: 'Ces jeux s’ouvrent sur leur site. Ils ne comptent ni dans ta journée ni dans tes séries.' },
  multi: { subtitle: 'Entre amis', note: 'Crée la partie sur le site du jeu, puis envoie son lien à tes amis. Ces jeux ne comptent ni dans ta journée ni dans tes séries.' },
}

/** Jeux « À volonté » et « À plusieurs » : de simples liens, rien n'est enregistré à l'ouverture. */
function ExtraGames({ category, page }: { category: ExtraCategory; page: PageState }) {
  const games = useExtraGames(category)
  if (!games) return null
  return (
    <GamesLayout page={page} subtitle={EXTRA_TEXTS[category].subtitle}>
      {page.editing ? (
        <GamesEditor games={games} catalog={EXTRA_CATALOG[category]} defaults={DEFAULT_EXTRAS[category]} onSave={(next) => void saveExtraGames(db, category, next)} />
      ) : (
        <>
          {games.length === 0 && <p className="text-sm text-muted">Aucun jeu ici : appuie sur « Modifier » pour en cocher.</p>}
          <ul className="space-y-2">
            {games.map((game, i) => (
              <li key={game.id}>
                <Card className="p-3">
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <GameMark name={game.name} index={i} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{game.name}</span>
                      {game.kind && <span className="block text-sm text-muted">{game.kind}</span>}
                    </span>
                    <span className="text-muted">
                      <Icon name="arrow" size={18} />
                    </span>
                  </a>
                </Card>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">{EXTRA_TEXTS[category].note}</p>
        </>
      )}
    </GamesLayout>
  )
}

function GameCard({ game, index, play, streak, today }: { game: Game; index: number; play?: Play; streak: number; today: string }) {
  const [editing, setEditing] = useState(false)
  const played = play !== undefined

  return (
    <Card className="p-3" done={played}>
      <div className="flex items-center gap-3">
        <GameMark name={game.name} index={index} />
        {/* noopener noreferrer : le site du jeu ne voit ni ne contrôle l'onglet de Daily. */}
        <a
          href={game.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void markPlayed(db, game.id, today)}
          // Le clic molette ouvre aussi le jeu, mais le navigateur ne le signale pas comme un clic.
          onAuxClick={(event) => {
            if (event.button === 1) void markPlayed(db, game.id, today)
          }}
          onContextMenu={(event) => {
            if (!played) return
            event.preventDefault()
            void unmarkPlayed(db, game.id, today)
          }}
          className="min-w-0 flex-1 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="block font-bold">{game.name}</span>
          {played ? (
            <span className="flex items-center gap-1 text-sm font-medium text-mint">
              <span className="pop inline-flex">
                <Icon name="check" size={16} />
              </span>
              Fait{play.score ? ` · ${scoreLabel(play.score)}` : ''}
            </span>
          ) : (
            <span className="block text-sm text-muted">{game.kind || 'À faire'}</span>
          )}
        </a>
        <Streak days={streak} label={`Série de ${game.name}`} />
        {played && (
          <button type="button" onClick={() => void unmarkPlayed(db, game.id, today)} className="shrink-0 rounded-lg px-2 py-2 text-xs text-muted hover:text-fg">
            Pas joué
          </button>
        )}
      </div>

      {played && !editing && (
        <div className="mt-3 flex items-center gap-3 border-t border-line pt-2 text-sm">
          {play.result ? (
            <>
              <span className="flex-1 truncate text-fg-soft">Résultat enregistré</span>
              <button type="button" onClick={() => setEditing(true)} className={ui.link}>
                Modifier
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className={ui.link}>
              Coller mon résultat (facultatif)
            </button>
          )}
        </div>
      )}
      {played && editing && <ResultForm game={game} initial={play.result ?? ''} today={today} onClose={() => setEditing(false)} />}
    </Card>
  )
}

function ResultForm({ game, initial, today, onClose }: { game: Game; initial: string; today: string; onClose: () => void }) {
  const [text, setText] = useState(initial)
  const [error, setError] = useState<string>()

  async function submit() {
    const outcome = await saveResult(db, game.id, today, text)
    if (outcome.ok) onClose()
    else setError(outcome.error)
  }

  return (
    <form
      className="mt-3 space-y-2 border-t border-line pt-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <label className="block text-sm text-fg-soft">
        Texte du bouton Partager de {game.name}
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_RESULT_LENGTH}
          rows={4}
          className={`mt-1 font-mono ${ui.input}`}
        />
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3 text-sm">
        <button type="submit" className={ui.primary}>
          Enregistrer
        </button>
        <button type="button" onClick={onClose} className="px-2 text-muted hover:text-fg">
          Annuler
        </button>
      </div>
    </form>
  )
}

function scoreLabel(score: NonNullable<Play['score']>): string {
  if (score.max === null) return `${score.attempts} coups`
  return score.attempts === null ? `Perdu (X/${score.max})` : `${score.attempts}/${score.max}`
}
