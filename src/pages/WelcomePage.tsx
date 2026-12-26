import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { CATALOG } from '../games/catalog'
import { db } from '../games/db'
import { MAX_THEMES, MIN_THEMES } from '../news/profiles'
import { isCovered, MEDIAS, TOPICS } from '../news/sources'
import { Icon, TONES, ui, type Tone } from '../ui/components'
import { finishWelcome, loadAnswers, missingTopics, type Answers } from '../welcome/store'

const toggle = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id])

/** Première visite (spec V3) : trois questions facultatives, puis le paquet. Rien n'est enregistré avant la fin. */
export function WelcomePage() {
  const saved = useLiveQuery(() => loadAnswers(db), [])
  const [answers, setAnswers] = useState<Answers>()
  const [step, setStep] = useState(0)
  const navigate = useNavigate()
  const current = answers ?? saved
  if (!current) return null

  const change = (part: Partial<Answers>) => setAnswers({ ...current, ...part })
  const finish = (result?: Answers) => void finishWelcome(db, result).then(() => navigate('/', { replace: true }))
  const missing = missingTopics(current.topics)

  const questions: { title: string; hint: string; tone: Tone; body: ReactNode }[] = [
    {
      title: 'De quoi veux-tu entendre parler ?',
      hint: `Choisis ${MIN_THEMES} à ${MAX_THEMES} thèmes, ou aucun pour un peu de tout.`,
      tone: 'yellow',
      body: (
        <div className="flex flex-wrap gap-2">
          {TOPICS.filter((t) => isCovered(t.id, current.sources) || current.topics.includes(t.id)).map((t) => {
            const on = current.topics.includes(t.id)
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                disabled={!on && current.topics.length >= MAX_THEMES}
                onClick={() => change({ topics: toggle(current.topics, t.id) })}
                className={`${on ? ui.primary : `${ui.secondary} bg-(--button)`} disabled:opacity-50`}
              >
                {on && <Icon name="check" size={18} />}
                {t.name}
              </button>
            )
          })}
        </div>
      ),
    },
    {
      title: 'Quels médias veux-tu lire ?',
      hint: 'Picore montre le titre et l’introduction ; l’article se lit chez le média.',
      tone: 'sky',
      body: <CheckList items={MEDIAS.map((m) => ({ id: m.name, name: m.name, note: m.note }))} chosen={current.sources} onToggle={(id) => change({ sources: toggle(current.sources, id) })} />,
    },
    {
      title: 'Tu joues à quoi ?',
      hint: 'Ces jeux quotidiens s’ouvrent sur leur site. Ceux de Picore sont toujours là.',
      tone: 'pink',
      body: <CheckList items={CATALOG.map((g) => ({ id: g.id, name: g.name, note: g.kind }))} chosen={current.gameIds} onToggle={(id) => change({ gameIds: toggle(current.gameIds, id) })} />,
    },
  ]
  const question = questions[step]
  if (!question) return null
  const last = step === questions.length - 1

  let warning = ''
  if (step === 0 && missing > 0) warning = `Encore ${missing} thème${missing > 1 ? 's' : ''}, ou aucun.`
  if (step === 1 && current.sources.length === 0) warning = 'Sans média, Picore n’a pas de news à te montrer.'

  return (
    <div className="mx-auto max-w-xl">
      <header className="mb-3.5 flex min-h-11 items-center justify-between gap-4 px-1">
        <p className="font-medium">
          Question {step + 1} sur {questions.length}
        </p>
        {/* Après la première question, passer garde les réponses déjà données. */}
        <button type="button" onClick={() => finish(step === 0 ? undefined : current)} className={ui.onPage}>
          {step === 0 ? 'Tout passer' : 'Passer la suite'}
        </button>
      </header>
      <section className={`${TONES[question.tone]} rounded-[34px] bg-surface p-6 text-fg`}>
        {step === 0 && <p className="mb-3 text-lg leading-snug">Bienvenue dans Picore : quelques cartes par jour pour comprendre l’actualité.</p>}
        <StepTitle key={step}>{question.title}</StepTitle>
        <p className="mt-3 mb-5 text-lg leading-snug">{question.hint}</p>
        {question.body}
        <p role="status" className="font-semibold not-empty:mt-4">
          {warning}
        </p>
        {/* Reste visible au-dessus du menu : la liste des jeux est longue. */}
        <div className="sticky bottom-[calc(3.9rem+env(safe-area-inset-bottom))] -mx-6 mt-3 -mb-6 flex gap-2 rounded-b-[34px] bg-surface px-6 pt-3 pb-6 lg:bottom-0">
          {step > 0 && (
            <button type="button" onClick={() => setStep(step - 1)} className={`${ui.secondary} min-h-14 bg-(--button) text-lg`}>
              Retour
            </button>
          )}
          <button type="button" disabled={step === 0 && missing > 0} onClick={() => (last ? finish(current) : setStep(step + 1))} className={`${ui.primary} min-h-14 flex-1 text-lg`}>
            {last ? 'Voir mon paquet' : 'Suivant'}
          </button>
        </div>
      </section>
      <p className="mt-3 px-1 text-sm text-muted">Tout se change plus tard. Tes choix restent sur cet appareil.</p>
    </div>
  )
}

/** Le titre prend le focus à chaque question : un lecteur d'écran l'annonce, et la page repart du haut. */
function StepTitle({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    void window.scrollTo(0, 0)
  }, [])
  return (
    <h1 ref={ref} tabIndex={-1} className="text-4xl leading-none font-extrabold tracking-tight text-balance outline-none">
      {children}
    </h1>
  )
}

function CheckList({ items, chosen, onToggle }: { items: readonly { id: string; name: string; note: string }[]; chosen: readonly string[]; onToggle: (id: string) => void }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.id}>
          <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
            <input type="checkbox" checked={chosen.includes(item.id)} onChange={() => onToggle(item.id)} className="size-5 shrink-0 accent-[var(--accent)]" />
            <span>
              <span className="block text-lg leading-snug font-semibold">{item.name}</span>
              <span className="block text-sm">{item.note}</span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  )
}
