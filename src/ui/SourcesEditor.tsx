import { db } from '../games/db'
import { FAMILIES, MEDIAS } from '../news/sources'
import { saveSources, useSources } from '../settings/settings'
import { Card } from './components'

/** « Choisir mes sources » : les médias, rangés par famille. */
export function SourcesEditor() {
  const sources = useSources()
  if (!sources) return null
  const toggle = (name: string, on: boolean) => void saveSources(db, on ? [...sources, name] : sources.filter((s) => s !== name))

  return (
    <Card>
      <h2 className="text-2xl font-extrabold">Mes sources</h2>
      <p className="mt-1 text-muted">Picore montre le titre et l’introduction ; l’article se lit chez le média.</p>
      {FAMILIES.map((family) => (
        <fieldset key={family.id} className="mt-5">
          <legend className="font-bold">{family.name}</legend>
          <ul className="mt-1 divide-y divide-line">
            {MEDIAS.filter((m) => m.family === family.id).map((m) => (
              <li key={m.name}>
                <label className="flex min-h-14 items-center gap-3 py-2">
                  <input type="checkbox" checked={sources.includes(m.name)} onChange={(e) => toggle(m.name, e.target.checked)} className="size-5 shrink-0 accent-[var(--accent)]" />
                  <span>
                    <span className="block font-semibold">{m.name}</span>
                    <span className="block text-sm text-muted">{m.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
      {sources.length === 0 && <p className="mt-4 font-semibold">Sans source, Picore n’a pas de news à te montrer.</p>}
    </Card>
  )
}
