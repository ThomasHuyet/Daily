import { useState } from 'react'
import { db } from '../games/db'
import { saveTopicSettings, useTopicSettings, type TopicSetting } from '../settings/settings'
import { Card, ui } from './components'

/** Sujets suivis et mots-clés. Ouvert par « Gérer » sur la page News. */
export function TopicsEditor() {
  const topics = useTopicSettings()
  if (!topics) return null
  const update = (id: string, patch: Partial<TopicSetting>) => void saveTopicSettings(db, topics.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  return (
    <Card>
      <h2 className="mb-1 font-bold">Sujets suivis</h2>
      <p className="mb-3 text-sm text-muted">Mots-clés facultatifs, séparés par des virgules : seuls les titres qui en contiennent un s’affichent.</p>
      <ul className="space-y-3">
        {topics.map((t) => (
          <li key={t.id} className="space-y-1">
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={t.followed} onChange={(e) => update(t.id, { followed: e.target.checked })} className="size-5 accent-[var(--accent)]" />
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
      <p className="mt-3 text-xs text-muted">Les médias s’ajoutent par une PR, après vérification de leurs conditions d’utilisation.</p>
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
  return <input className={ui.input} placeholder="ex. IA, espace" aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} />
}
