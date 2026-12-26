import { useState } from 'react'
import { db } from '../games/db'
import { isCovered } from '../news/sources'
import { saveTopicSettings, useSources, useTopicSettings, type TopicSetting } from '../settings/settings'
import { Card, Icon, ui } from './components'

const iconButton = 'flex size-11 items-center justify-center rounded-xl text-fg hover:bg-surface-2 disabled:text-muted disabled:hover:bg-transparent'

/** Thèmes suivis et mots-clés. Ouvert par « Choisir mes thèmes » sur la page News. */
export function TopicsEditor() {
  const topics = useTopicSettings()
  const sources = useSources()
  if (!topics || !sources) return null
  const update = (id: string, patch: Partial<TopicSetting>) => void saveTopicSettings(db, topics.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const move = (i: number, delta: number) => {
    const next = [...topics]
    const [item] = next.splice(i, 1)
    if (item) next.splice(i + delta, 0, item)
    void saveTopicSettings(db, next)
  }

  return (
    <Card>
      <h2 className="mb-1 font-bold">Thèmes suivis</h2>
      <p className="mb-3 text-sm text-muted">
        Ils ont une rangée dans la page News, dans cet ordre, après ceux de ton profil. Filtre facultatif par thème : des mots-clés séparés par des virgules, et seuls les titres qui en contiennent un s’affichent.
      </p>
      <ul className="space-y-3">
        {topics.map((t, i) => (
          <li key={t.id} className="space-y-1">
            <div className="flex items-center gap-1">
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input type="checkbox" checked={t.followed} onChange={(e) => update(t.id, { followed: e.target.checked })} className="size-5 accent-[var(--accent)]" />
                <span className="font-bold">
                  {t.name}
                  {!isCovered(t.id, sources) && <span className="block text-sm font-normal text-muted">Aucune de tes sources n’en parle</span>}
                </span>
              </label>
              <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Monter ${t.name}`}>
                <Icon name="up" />
              </button>
              <button type="button" className={iconButton} disabled={i === topics.length - 1} onClick={() => move(i, 1)} aria-label={`Descendre ${t.name}`}>
                <Icon name="down" />
              </button>
            </div>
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
  return <input className={ui.input} placeholder="Filtre facultatif, ex. IA, espace" aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} />
}
