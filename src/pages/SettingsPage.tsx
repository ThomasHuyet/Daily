import { useState } from 'react'
import type { Game } from '../games/catalog'
import { DEFAULT_GAMES } from '../games/catalog'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { exportBackup, importBackup, readBackup, type Backup } from '../settings/backup'
import { gameSchema, newGameId, saveGames, saveTopicSettings, useGames, useTopicSettings, type TopicSetting } from '../settings/settings'
import { Card, PageTitle } from '../ui/components'

const input =
  'w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none'
const link = 'text-sm text-amber-400 hover:underline disabled:text-slate-600 disabled:no-underline'

export function SettingsPage() {
  return (
    <>
      <PageTitle subtitle="Tout reste sur cet appareil.">Réglages</PageTitle>
      <div className="space-y-4">
        <GamesSettings />
        <TopicsSettings />
        <BackupSettings />
      </div>
    </>
  )
}

function GamesSettings() {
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
      <h2 className="mb-3 font-semibold">Jeux</h2>
      <ul className="divide-y divide-slate-700">
        {games.map((game, i) => (
          <li key={game.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate">{game.name}</span>
            <button type="button" className={link} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Monter ${game.name}`}>
              ↑
            </button>
            <button type="button" className={link} disabled={i === games.length - 1} onClick={() => move(i, 1)} aria-label={`Descendre ${game.name}`}>
              ↓
            </button>
            <button type="button" className="text-sm text-slate-400 hover:text-red-400" onClick={() => void saveGames(db, games.filter((g) => g.id !== game.id))}>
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
        <p className="text-sm text-slate-300">Ajouter un jeu (lien vers son site officiel)</p>
        <input className={input} placeholder="Nom" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nom du jeu" />
        <input className={input} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" aria-label="Adresse du jeu" />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-4">
          <button type="submit" className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-amber-300">
            Ajouter
          </button>
          <button type="button" className={link} onClick={() => void saveGames(db, [...DEFAULT_GAMES])}>
            Revenir à la liste par défaut
          </button>
        </div>
      </form>
      <p className="mt-2 text-xs text-slate-500">Retirer un jeu garde son historique : il revient avec ses stats si tu le rajoutes avec le même nom.</p>
    </Card>
  )
}

function TopicsSettings() {
  const topics = useTopicSettings()
  if (!topics) return null
  const update = (id: string, patch: Partial<TopicSetting>) => void saveTopicSettings(db, topics.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Sujets de news</h2>
      <p className="mb-3 text-sm text-slate-400">Mots-clés facultatifs, séparés par des virgules : seuls les titres qui en contiennent un s’affichent.</p>
      <ul className="space-y-3">
        {topics.map((t) => (
          <li key={t.id} className="space-y-1">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={t.followed} onChange={(e) => update(t.id, { followed: e.target.checked })} className="accent-amber-400" />
              <span>{t.name}</span>
            </label>
            {t.followed && (
              <KeywordsInput
                key={t.keywords.join(',')}
                initial={t.keywords}
                label={`Mots-clés pour ${t.name}`}
                onSave={(keywords) => update(t.id, { keywords })}
              />
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-500">Les médias s’ajoutent par une PR, après vérification de leurs conditions d’utilisation.</p>
    </Card>
  )
}

function KeywordsInput({ initial, label, onSave }: { initial: string[]; label: string; onSave: (keywords: string[]) => void }) {
  const [value, setValue] = useState(initial.join(', '))
  const save = () =>
    onSave(
      [...new Set(value.split(',').map((k) => k.trim()).filter(Boolean))]
        .slice(0, 20)
        .map((k) => k.slice(0, 40)),
    )
  return <input className={input} placeholder="ex. IA, espace" aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} />
}

function BackupSettings() {
  const [pending, setPending] = useState<Backup>()
  const [message, setMessage] = useState<string>()

  async function download() {
    const backup = await exportBackup(db)
    const href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = href
    a.download = `daily-sauvegarde-${dayOf()}.json`
    a.click()
    URL.revokeObjectURL(href)
    setMessage(`Sauvegarde téléchargée : ${backup.plays.length} jeux joués.`)
  }

  async function pick(file: File | undefined) {
    if (!file) return
    if (file.size > 10_000_000) return setMessage('Fichier trop lourd pour une sauvegarde Daily.')
    const result = readBackup(await file.text())
    if (result.ok) {
      setPending(result.backup)
      setMessage(undefined)
    } else setMessage(result.error)
  }

  async function confirm() {
    if (!pending) return
    await importBackup(db, pending)
    setMessage(`Import terminé : ${pending.plays.length} jeux joués.`)
    setPending(undefined)
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold">Sauvegarde</h2>
      <p className="mb-3 text-sm text-slate-400">Un fichier avec tes jeux joués et tes réglages, pour garder une copie ou passer du PC au téléphone.</p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => void download()} className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-amber-300">
          Exporter
        </button>
        <label className={`${link} cursor-pointer`}>
          Importer un fichier…
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      </div>
      {pending && (
        <div className="mt-3 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-sm text-amber-100">
          <p>
            Sauvegarde du {new Date(pending.exportedAt).toLocaleDateString('fr-FR')} : {pending.plays.length} jeux joués. L’import <strong>remplace</strong> les jeux joués et
            les réglages de cet appareil.
          </p>
          <div className="mt-2 flex gap-4">
            <button type="button" onClick={() => void confirm()} className="rounded-lg bg-amber-400 px-3 py-1.5 font-medium text-slate-950 hover:bg-amber-300">
              Remplacer mes données
            </button>
            <button type="button" onClick={() => setPending(undefined)} className="text-slate-300 hover:text-slate-100">
              Annuler
            </button>
          </div>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-slate-300">{message}</p>}
    </Card>
  )
}
