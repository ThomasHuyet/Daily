import { useState } from 'react'
import { db } from '../games/db'
import { CURIOUS, MAX_THEMES, MIN_THEMES, PROFILES, themesOf, type ProfileChoice } from '../news/profiles'
import { useReading } from '../news/ownFeeds'
import { TOPICS } from '../news/sources'
import { chooseProfile } from '../packet/profile'
import { useProfile, useTopicSettings } from '../settings/settings'
import { Card, Icon, ui } from './components'

const nameOf = (id: string) => TOPICS.find((t) => t.id === id)?.name
const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id])

/** « Mon profil » : ce que montre la page Aujourd'hui. Des profils qui se combinent, ou ses propres thèmes. */
export function ProfileEditor() {
  const choice = useProfile()
  if (!choice) return null
  const own = choice.topics.length > 0
  const curious = !own && choice.profiles.length === 0
  const themes = themesOf(choice).map(nameOf)

  return (
    <Card className="mb-3 p-5">
      <h2 className="text-2xl font-extrabold tracking-tight">Mon profil</h2>
      <p className="mt-1 text-muted">Il choisit les news de la page Aujourd’hui. Tu peux en combiner plusieurs. En politique, tous les profils voient les mêmes sources.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Choice on={curious} onClick={() => void chooseProfile(db, { profiles: [], topics: [] })}>
          {CURIOUS.name}
        </Choice>
        {PROFILES.map((p) => {
          const on = !own && choice.profiles.includes(p.id)
          return (
            <Choice key={p.id} on={on} onClick={() => void chooseProfile(db, { profiles: own ? [p.id] : toggle(choice.profiles, p.id), topics: [] })}>
              {p.name}
            </Choice>
          )
        })}
      </div>
      <p role="status" className="mt-3">
        {curious ? 'Tous les thèmes que tu suis.' : `${themes.join(', ')}. Plus une carte «\u00a0Pour changer\u00a0», prise ailleurs.`}
      </p>
      <OwnThemes key={choice.topics.join()} choice={choice} />
    </Card>
  )
}

/** Choix des thèmes un par un. Rien n'est enregistré tant qu'il n'y en a pas assez. */
function OwnThemes({ choice }: { choice: ProfileChoice }) {
  const reading = useReading()
  const topics = useTopicSettings()
  const [draft, setDraft] = useState<string[]>(choice.topics)
  const [open, setOpen] = useState(choice.topics.length > 0)
  if (!reading || !topics) return null

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${ui.secondary} mt-3`}>
        Choisir mes thèmes un par un
      </button>
    )
  }

  const ready = draft.length >= MIN_THEMES
  const saved = draft.join() === choice.topics.join()
  return (
    <fieldset className="mt-4 border-t border-line pt-4">
      <legend className="sr-only">Mes thèmes</legend>
      <p className="font-semibold">
        Choisis {MIN_THEMES} à {MAX_THEMES} thèmes ({draft.length} choisi{draft.length > 1 ? 's' : ''})
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {topics
          .filter((t) => reading.covers(t.id) || draft.includes(t.id))
          .map((t) => {
            const on = draft.includes(t.id)
            return (
              <Choice key={t.id} on={on} disabled={!on && draft.length >= MAX_THEMES} onClick={() => setDraft(toggle(draft, t.id))}>
                {t.name}
              </Choice>
            )
          })}
      </div>
      <button type="button" disabled={!ready || saved} onClick={() => void chooseProfile(db, { profiles: [], topics: draft })} className={`${ui.primary} mt-3 w-full`}>
        {saved && ready ? 'Thèmes enregistrés' : 'Utiliser ces thèmes'}
      </button>
    </fieldset>
  )
}

function Choice({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`${on ? ui.primary : ui.secondary} disabled:opacity-50`}>
      {on && <Icon name="check" size={18} />}
      {children}
    </button>
  )
}
