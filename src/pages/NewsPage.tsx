import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { db } from '../games/db'
import { dayOf } from '../lib/days'
import { useToday } from '../lib/useToday'
import { themesOf } from '../news/profiles'
import { useReading } from '../news/ownFeeds'
import { useSeenBefore } from '../news/seen'
import { KEEP_DAYS, markRead, topicsReadOn, WEEK } from '../news/store'
import { pickCards, type Subject } from '../news/subjects'
import { useEdition } from '../news/useEdition'
import { useInterestSubjects, useSubjects } from '../news/useSubjects'
import type { Project } from '../projects/project'
import { ProjectCard } from '../projects/ProjectCard'
import { useProject } from '../projects/store'
import {
  saveInterests,
  useFavorites,
  useInterests,
  useProfile,
  useTopicSettings,
  type Favorite,
} from '../settings/settings'
import { SourceNote } from '../subjects/SourceNote'
import { cardBox, CardRow, cardTitle, PAGE, rowItem, SubjectCards, SubjectRow, toneOf, wholeCard } from '../subjects/SubjectCards'
import { SubjectPage } from '../subjects/SubjectPage'
import { sourceAndDate } from '../subjects/text'
import { Card, Icon, PageTitle, ui } from '../ui/components'
import { FavoriteButton } from '../ui/FavoriteButton'
import { ProfileEditor } from '../ui/ProfileEditor'
import { FeedsEditor } from '../ui/FeedsEditor'
import { SourcesEditor } from '../ui/SourcesEditor'
import { TabBar } from '../ui/TabBar'
import { TopicsEditor } from '../ui/TopicsEditor'

const INTERESTS = 'interets'
const FAVORITES = 'favoris'

const VIEWS = [
  { id: 'semaine', name: 'Semaine' },
  { id: 'mois', name: 'Mois' },
  { id: 'themes', name: 'Thèmes' },
] as const

/**
 * Page News (spec V3) : les sujets de la semaine, ceux du mois vus par plusieurs articles, ou une rangée
 * de cartes par thème. Tout tient dans l'adresse : le bouton Retour du téléphone referme une fiche.
 */
export function NewsPage() {
  const today = useToday()
  const { status, refresh, complete } = useEdition(today)
  const editions = useLiveQuery(() => db.editions.toArray(), [])
  const topicsRead = useLiveQuery(() => topicsReadOn(db, today), [today])
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const view = VIEWS.find((v) => v.id === params.get('vue'))?.id ?? (params.has('onglet') ? 'themes' : 'semaine')
  const subjects = useSubjects(view === 'semaine' ? WEEK : KEEP_DAYS)
  const interesting = useInterestSubjects()
  const linkTo = (s: Subject) => `?${new URLSearchParams({ vue: view, sujet: s.lead.link })}`

  // Lus ici et non dans l'onglet : en refermant une fiche, la liste est complète aussitôt et retrouve sa position.
  const topics = useTopicSettings()
  const reading = useReading()
  const interests = useInterests()
  const profile = useProfile()
  const favorites = useFavorites()
  const project = useProject(today)
  const seen = useSeenBefore(today)
  const link = params.get('sujet')
  const position = useRef(0)
  useEffect(() => {
    if (link) return
    if (position.current > 0) void window.scrollTo(0, position.current)
    const save = () => {
      position.current = window.scrollY
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [link])

  const managing = params.get('regler')
  if (managing) {
    return (
      <>
        <PageTitle
          action={
            <button
              type="button"
              className={ui.onPage}
              onClick={() => {
                void complete()
                setParams({ vue: view }, { replace: true })
              }}
            >
              <Icon name="check" size={18} />
              Terminé
            </button>
          }
        >
          News
        </PageTitle>
        {managing === 'sources' ? (
          <div className="space-y-3">
            <SourcesEditor />
            <FeedsEditor />
          </div>
        ) : (
          <ProfileAndTopics />
        )}
      </>
    )
  }

  if (link) {
    if (!subjects || !interesting) return null
    const subject = [...subjects, ...interesting].find((s) => s.articles.some((a) => a.link === link))
    // Ouverte depuis la liste, la fiche se referme en revenant en arrière : la liste garde sa position.
    const back = () => (window.history.state?.idx > 0 ? void navigate(-1) : setParams({ vue: view }, { replace: true }))
    if (subject) return <SubjectPage key={link} subject={subject} onBack={back} />
  }

  const shown = view === 'mois' ? subjects?.filter((s) => s.articles.length > 1) : subjects
  const count = Math.max(Number.parseInt(params.get('nombre') ?? '', 10) || PAGE, PAGE)
  const failed = [...new Set((editions ?? []).flatMap((e) => e.failed))]

  return (
    <>
      <PageTitle subtitle={topicsRead ? `${topicsRead} thème${topicsRead > 1 ? 's' : ''} lu${topicsRead > 1 ? 's' : ''} aujourd’hui` : undefined}>News</PageTitle>
      <TabBar label="Période" panelId="panneau-vue" tabs={VIEWS} current={view} onSelect={(id) => setParams({ vue: id }, { replace: true })} />
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => void refresh()} disabled={status === 'loading'} className={`inline-flex min-h-11 items-center gap-1 ${ui.link}`}>
          <Icon name="refresh" size={16} />
          {status === 'loading' ? 'Chargement…' : 'Actualiser'}
        </button>
        {status === 'error' && <span className="text-danger">Impossible de joindre le serveur des news. Les titres déjà reçus restent affichés.</span>}
        {failed.length > 0 && status !== 'error' && <span className="text-muted">Flux indisponible : {failed.join(', ')}.</span>}
      </div>
      <div role="tabpanel" id="panneau-vue" aria-label={VIEWS.find((v) => v.id === view)?.name}>
        {view === 'themes' ? (
          subjects &&
          interesting &&
          topics &&
          reading &&
          profile &&
          interests &&
          seen &&
          favorites && (
            <ThemesView
              topics={themesFirst(topics.filter((t) => t.followed && reading.covers(t.id)), themesOf(profile))}
              interests={interests}
              favorites={favorites}
              subjects={subjects}
              interesting={interesting}
              project={project}
              seen={seen}
              section={params.get('onglet')}
              linkTo={linkTo}
              onManage={() => setParams({ vue: view, regler: 'themes' })}
            />
          )
        ) : (
          shown &&
          (shown.length > 0 ? (
            <SubjectCards
              subjects={shown}
              count={count}
              onMore={() => setParams({ vue: view, nombre: String(count + PAGE) }, { replace: true })}
              linkTo={linkTo}
            />
          ) : (
            <Card className="p-5 text-muted">{emptyText(view, status === 'loading')}</Card>
          ))
        )}
      </div>
      <button type="button" onClick={() => setParams({ vue: view, regler: 'sources' })} className={`${ui.onPage} mt-2.5 min-h-14 w-full rounded-[20px] text-lg`}>
        Choisir mes sources
      </button>
    </>
  )
}

/** Les thèmes du profil en tête, les autres ensuite, dans l'ordre choisi. */
function themesFirst<T extends { id: string }>(topics: readonly T[], themes: readonly string[]): T[] {
  return [...themes.flatMap((id) => topics.find((t) => t.id === id) ?? []), ...topics.filter((t) => !themes.includes(t.id))]
}

function ProfileAndTopics() {
  return (
    <>
      <ProfileEditor />
      <TopicsEditor />
    </>
  )
}

function emptyText(view: 'semaine' | 'mois', loading: boolean): string {
  if (loading) return 'Les sujets arrivent…'
  return view === 'mois' ? 'Aucun sujet n’a encore réuni deux articles ce mois-ci.' : 'Pas de sujet cette semaine dans les thèmes et les sources que tu as choisis.'
}

/** Onglet « Thèmes » : une rangée de cartes par thème suivi, puis « Mes intérêts » et « Favoris ». */
function ThemesView({ topics, interests, favorites, subjects, interesting, project, seen, section, linkTo, onManage }: ThemesViewProps) {
  // « Voir les favoris » sur la page Moi arrive directement à la bonne rangée.
  useEffect(() => {
    if (section) document.getElementById(`rangee-${section}`)?.scrollIntoView()
  }, [section])

  return (
    <div className="space-y-8">
      {topics.map((t, row) => {
        const cards = pickCards(subjects.filter((s) => s.lead.topic === t.id), undefined, seen)
        const extra = t.id === 'tech' && project ? <ProjectCard project={project} index={row + Math.min(cards.length, 1)} /> : undefined
        return (
          <Row key={t.id} id={t.id} title={t.name}>
            {cards.length > 0 || extra ? (
              <SubjectRow id={t.id} label={t.name} subjects={cards} linkTo={linkTo} tone={row} extra={extra} seen={seen} />
            ) : (
              <Card className="p-5 text-muted">Pas de sujet ce mois-ci.</Card>
            )}
          </Row>
        )
      })}
      <Row id={INTERESTS} title="Mes intérêts">
        <InterestsEditor interests={interests} />
        {interesting.length > 0 && <SubjectRow id={INTERESTS} label="Mes intérêts" subjects={pickCards(interesting, undefined, seen)} linkTo={linkTo} tone={topics.length} topic seen={seen} />}
        {interests.length > 0 && interesting.length === 0 && <Card className="p-5 text-muted">Aucun titre du mois ne parle de tes intérêts.</Card>}
      </Row>
      <Row id={FAVORITES} title="Favoris">
        <FavoritesRow favorites={favorites} />
      </Row>
      <button type="button" onClick={onManage} className={`${ui.onPage} min-h-14 w-full rounded-[20px] text-lg`}>
        Mon profil et mes thèmes
      </button>
    </div>
  )
}

interface ThemesViewProps {
  /** Thèmes suivis qu'au moins une source alimente. */
  topics: readonly { id: string; name: string }[]
  interests: string[]
  favorites: Favorite[]
  /** Sujets du mois dans les thèmes suivis. */
  subjects: readonly Subject[]
  /** Sujets du mois qui parlent des intérêts. */
  interesting: readonly Subject[]
  /** Projet GitHub de la semaine, montré dans Tech. */
  project: Project | null
  /** Articles des cartes déjà affichées un autre jour. */
  seen: ReadonlySet<string>
  /** Rangée à montrer en arrivant. */
  section: string | null
  linkTo: (subject: Subject) => string
  onManage: () => void
}

function Row({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={`rangee-${id}`} aria-labelledby={`titre-${id}`} className="scroll-mt-4 space-y-2.5">
      <h2 id={`titre-${id}`} className="text-2xl font-extrabold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  )
}

function InterestsEditor({ interests }: { interests: string[] }) {
  const [value, setValue] = useState('')
  const add = () => {
    if (!value.trim() || interests.length >= 20) return
    void saveInterests(db, [...interests, value.trim().slice(0, 40)])
    setValue('')
  }
  return (
    <Card>
      <p className="mb-2 text-sm text-muted">Les sujets de tous les thèmes qui contiennent un de ces mots, sans tenir compte des accents ni des majuscules.</p>
      <ul className="mb-2 flex flex-wrap gap-2" aria-label="Mes intérêts">
        {interests.map((k) => (
          <li key={k}>
            <button
              type="button"
              onClick={() => void saveInterests(db, interests.filter((i) => i !== k))}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-2 pr-2 pl-3 text-sm font-bold hover:bg-line"
              aria-label={`Retirer l’intérêt ${k}`}
            >
              {k}
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input className={ui.input} value={value} onChange={(e) => setValue(e.target.value)} maxLength={40} placeholder="ex. IA, F1, Mars" aria-label="Nouvel intérêt" />
        <button type="submit" className={ui.primary} aria-label="Ajouter l’intérêt" disabled={interests.length >= 20}>
          <Icon name="plus" size={18} />
        </button>
      </form>
    </Card>
  )
}

function FavoritesRow({ favorites }: { favorites: Favorite[] }) {
  if (favorites.length === 0) return <Card className="p-5 text-muted">Touche l’étoile d’un sujet pour le garder ici. Les favoris restent jusqu’à ce que tu les retires.</Card>
  return (
    <CardRow id={FAVORITES} label="Favoris">
      {favorites.map((f, i) => (
        <li key={f.link} className={rowItem}>
          <article className={`${toneOf(i + 1)} ${cardBox}`}>
            <h3 className={cardTitle}>
              <a href={f.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, f.link, undefined, dayOf())} className={wholeCard}>
                {f.title}
              </a>
            </h3>
            <div className="mt-auto flex items-end justify-between gap-2 pt-1">
              <div>
                <p className="text-sm font-semibold">{sourceAndDate(f)}</p>
                <SourceNote source={f.source} own={f.own} />
              </div>
              <span className="relative z-10 -mr-2 -mb-2">
                <FavoriteButton headline={{ ...f, summary: '' }} />
              </span>
            </div>
          </article>
        </li>
      ))}
    </CardRow>
  )
}
