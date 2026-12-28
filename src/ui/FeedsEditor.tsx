import { useState, type FormEvent } from 'react'
import { db } from '../games/db'
import { addFeed, fetchFeed, FeedReadError, MAX_FEEDS, pauseFeed, removeFeed, saveCode, useCode, useFeeds, type OwnFeed } from '../news/ownFeeds'
import { KEEP_DAYS } from '../news/store'
import { TOPICS } from '../news/sources'
import { Card, Icon, ui } from './components'

/** Ce que Daily a lu à l'adresse donnée, à vérifier avant d'ajouter le flux. */
interface Found {
  url: string
  name: string
  titles: string[]
  /** Aucun article assez récent pour s'afficher aujourd'hui. */
  quiet: boolean
}

/** « Mes flux », sous les médias : ajouter l'adresse d'un flux, le mettre en pause ou le retirer. */
export function FeedsEditor() {
  const feeds = useFeeds()
  const code = useCode()
  if (!feeds || code === undefined) return null
  return (
    <Card>
      <h2 className="text-2xl font-extrabold">Mes flux</h2>
      <p className="mt-1 text-muted">Ajoute un média qui n’est pas dans la liste, avec l’adresse de son flux RSS. Il n’est ajouté que pour toi, sur cet appareil.</p>
      {feeds.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {feeds.map((f) => (
            <FeedRow key={f.url} feed={f} />
          ))}
        </ul>
      )}
      {feeds.length > 0 && code === '' ? (
        <RenewCode />
      ) : feeds.length < MAX_FEEDS ? (
        <AddFeed savedCode={code} />
      ) : (
        <p className="mt-4 font-semibold">Tu as atteint {MAX_FEEDS} flux. Retires-en un pour en ajouter un autre.</p>
      )}
    </Card>
  )
}

/** Code changé par Thomas, ou absent après l'import d'une sauvegarde : le saisir suffit, les flux restent. */
function RenewCode() {
  const [code, setCode] = useState('')
  return (
    <form
      className="mt-3 rounded-2xl bg-surface-2 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        void saveCode(db, code)
      }}
    >
      <p className="font-semibold">Tes flux attendent le code d’invitation. S’il a changé, saisis le nouveau.</p>
      <div className="mt-2 flex gap-2">
        <input aria-label="Nouveau code d’invitation" autoCapitalize="none" autoComplete="off" spellCheck={false} className={ui.input} value={code} onChange={(e) => setCode(e.target.value)} maxLength={200} required />
        <button type="submit" className={ui.primary}>
          Valider
        </button>
      </div>
    </form>
  )
}

function FeedRow({ feed }: { feed: OwnFeed }) {
  const [removing, setRemoving] = useState(false)
  return (
    <li className="py-2.5">
      <div className="flex items-center gap-3">
        <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
          <input type="checkbox" checked={!feed.paused} onChange={(e) => void pauseFeed(db, feed.url, !e.target.checked)} className="size-5 shrink-0 accent-[var(--accent)]" />
          <span className="min-w-0">
            <span className="block font-semibold break-words">{feed.name}</span>
            <span className="block text-sm text-muted">
              {TOPICS.find((t) => t.id === feed.topic)?.name}
              {feed.paused && ', en pause'}
            </span>
          </span>
        </label>
        {!removing && (
          <button type="button" onClick={() => setRemoving(true)} aria-label={`Retirer ${feed.name}`} className={`${ui.secondary} shrink-0`}>
            Retirer
          </button>
        )}
      </div>
      {removing && (
        <div className="mt-2">
          <p className="text-sm">Ses articles seront effacés de cet appareil, sauf tes favoris.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void removeFeed(db, feed.url)} className={ui.primary}>
              Retirer ce flux
            </button>
            <button type="button" onClick={() => setRemoving(false)} className={ui.secondary}>
              Garder
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

function AddFeed({ savedCode }: { savedCode: string }) {
  const [code, setCode] = useState('')
  /** Le code n'est demandé que s'il manque, ou s'il vient d'être refusé. */
  const [refused, setRefused] = useState(false)
  const askCode = refused || savedCode === ''
  const [url, setUrl] = useState('')
  const [found, setFound] = useState<Found>()
  const [topic, setTopic] = useState('')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string>()
  const [added, setAdded] = useState<string>()

  async function check(event: FormEvent) {
    event.preventDefault()
    const address = url.trim()
    setReading(true)
    setError(undefined)
    setAdded(undefined)
    try {
      const { name, headlines } = await fetchFeed(address, askCode ? code.trim() : savedCode)
      if (askCode) await saveCode(db, code)
      setRefused(false)
      const latest = headlines.toSorted((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      if (!latest[0]) setError('Ce flux n’a aucun article daté : Daily n’aurait rien à te montrer.')
      else setFound({ url: address, name, titles: latest.slice(0, 3).map((h) => h.title), quiet: Date.now() - Date.parse(latest[0].publishedAt) > KEEP_DAYS * 86_400_000 })
    } catch (e) {
      setError(e instanceof FeedReadError ? e.message : 'La lecture a échoué. Réessaie.')
      if (e instanceof FeedReadError && e.badCode) setRefused(true)
    }
    setReading(false)
  }

  function reset() {
    setFound(undefined)
    setTopic('')
    setError(undefined)
  }

  async function add(event: FormEvent) {
    event.preventDefault()
    if (!found) return
    const problem = await addFeed(db, { url: found.url, name: found.name, topic })
    if (problem) return setError(problem)
    setAdded(found.name.trim())
    setUrl('')
    reset()
  }

  if (found) {
    return (
      <form onSubmit={(e) => void add(e)} className="mt-4 space-y-3 border-t border-line pt-4">
        <p className="font-bold">C’est bien ce média ?</p>
        <ul className="list-disc space-y-1 pl-5">
          {found.titles.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
        {found.quiet && <p className="text-sm font-semibold">Son dernier article a plus d’un mois : rien ne s’affichera avant le prochain.</p>}
        <label className="block text-sm font-semibold">
          Nom affiché sur les cartes
          <input className={`${ui.input} mt-1`} value={found.name} onChange={(e) => setFound({ ...found, name: e.target.value })} maxLength={80} required />
        </label>
        <label className="block text-sm font-semibold">
          Thème de ses articles
          <select className={`${ui.input} mt-1 min-h-11`} value={topic} onChange={(e) => setTopic(e.target.value)} required>
            <option value="" disabled>
              Choisis un thème
            </option>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-muted">Vérifie que ce média autorise la lecture de son flux pour ton usage personnel.</p>
        {error && (
          <p role="alert" className="font-semibold text-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="submit" className={ui.primary}>
            <Icon name="plus" size={18} />
            Ajouter ce flux
          </button>
          <button type="button" onClick={reset} className={ui.secondary}>
            Annuler
          </button>
        </div>
      </form>
    )
  }

  return (
    <form onSubmit={(e) => void check(e)} className="mt-4">
      <label className="block text-sm font-semibold">
        Adresse du flux
        <input
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          className={`${ui.input} mt-1`}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          maxLength={2000}
          placeholder="https://"
          required
        />
      </label>
      {askCode && (
        <label className="mt-3 block text-sm font-semibold">
          Code d’invitation
          <input autoCapitalize="none" autoComplete="off" spellCheck={false} className={`${ui.input} mt-1`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={200} required />
          <span className="mt-1 block font-normal text-muted">Donné avec Daily, à saisir une seule fois. Pendant le test, l’ajout de flux est réservé aux invités.</span>
        </label>
      )}
      <button type="submit" className={`${ui.primary} mt-2 w-full`} disabled={reading}>
        {reading ? 'Lecture…' : 'Lire ce flux'}
      </button>
      {error && (
        <p role="alert" className="mt-2 font-semibold text-danger">
          {error}
        </p>
      )}
      {added && (
        <p role="status" className="mt-2 font-semibold">
          {added} est ajouté. Ses articles arrivent quand tu touches «{'\u00a0'}Terminé{'\u00a0'}».
        </p>
      )}
    </form>
  )
}
