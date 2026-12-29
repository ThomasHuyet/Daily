import { useState } from 'react'
import { Link } from 'react-router'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { exportBackup, importBackup, readBackup, type Backup } from '../settings/backup'
import { MEDIAS } from '../news/sources'
import { saveTodayCard, useTodayCard } from '../settings/settings'
import { setTheme, THEME_CHOICES, useThemeChoice } from '../settings/theme'
import { Card, PageTitle, ui } from '../ui/components'

/** Options générales seulement : jeux et sujets se règlent sur leurs pages (spec V2). */
export function SettingsPage() {
  return (
    <>
      <PageTitle subtitle="Options générales">Réglages</PageTitle>
      <div className="space-y-4">
        <ThemeSettings />
        <TodayCardSettings />
        <BackupSettings />
        <WelcomeAgain />
        <About />
      </div>
    </>
  )
}

function ThemeSettings() {
  const choice = useThemeChoice()
  return (
    <Card>
      <h2 className="mb-3 font-bold">Thème</h2>
      <div role="radiogroup" aria-label="Thème" className="grid grid-cols-3 gap-2">
        {THEME_CHOICES.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={choice === t.id}
            onClick={() => setTheme(t.id)}
            className={choice === t.id ? ui.primary : ui.secondary}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">« Système » suit le réglage clair ou sombre de ton appareil. Ce choix reste sur cet appareil.</p>
    </Card>
  )
}

function TodayCardSettings() {
  const shown = useTodayCard()
  if (!shown) return null
  return (
    <Card>
      <h2 className="mb-1 font-bold">Cartes du jour</h2>
      <p className="mb-2 text-sm text-muted">Ce qui s’affiche sur la page Aujourd’hui.</p>
      {(
        [
          ['quote', 'Citation du jour'],
          ['fact', 'Geste utile du jour'],
          ['question', 'Question de la semaine'],
        ] as const
      ).map(([key, label]) => (
        <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={shown[key]} onChange={(e) => void saveTodayCard(db, { ...shown, [key]: e.target.checked })} className="size-5 accent-[var(--accent)]" />
          {label}
        </label>
      ))}
    </Card>
  )
}

function WelcomeAgain() {
  return (
    <Card>
      <h2 className="mb-1 font-bold">Questions de départ</h2>
      <p className="mb-3 text-sm text-muted">Tes thèmes, tes médias et tes jeux, comme à la première visite. Tes réponses actuelles sont déjà cochées.</p>
      <Link to="/bienvenue" className={ui.secondary}>
        Revoir les questions
      </Link>
    </Card>
  )
}

function About() {
  return (
    <Card>
      <h2 className="mb-1 font-bold">À propos</h2>
      <p className="text-sm text-fg-soft">
        Daily ouvre chaque jeu sur son site officiel. Les titres et les introductions des news viennent des flux publics de médias qui permettent de les reprendre :{' '}
        {MEDIAS.map((m) => m.name).join(', ')}. Les articles se lisent sur le site du média.
      </p>
      <p className="mt-2 text-xs text-muted">Tes données restent sur cet appareil.</p>
    </Card>
  )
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
      <h2 className="mb-1 font-bold">Sauvegarde</h2>
      <p className="mb-3 text-sm text-muted">Un fichier avec tes jeux joués et tes réglages, pour garder une copie ou passer du PC au téléphone.</p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => void download()} className={ui.primary}>
          Exporter
        </button>
        <label className={`${ui.secondary} cursor-pointer`}>
          Importer un fichier…
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      </div>
      {pending && (
        <div className="mt-3 rounded-xl border border-accent/60 bg-accent/10 p-3 text-sm text-fg">
          <p>
            Sauvegarde du {new Date(pending.exportedAt).toLocaleDateString('fr-FR')} : {pending.plays.length} jeux joués. L’import <strong>remplace</strong> les jeux joués et
            les réglages de cet appareil.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => void confirm()} className={ui.primary}>
              Remplacer mes données
            </button>
            <button type="button" onClick={() => setPending(undefined)} className="px-2 text-fg-soft hover:text-fg">
              Annuler
            </button>
          </div>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-fg-soft">{message}</p>}
    </Card>
  )
}
