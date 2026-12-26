import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { db, type StoredHeadline } from '../games/db'
import { dayOf } from '../lib/days'
import { useToday } from '../lib/useToday'
import { EDITION_SIZE } from '../news/edition'
import type { Headline } from '../news/headline'
import { isCovered } from '../news/sources'
import { headlinesSince, KEEP_DAYS, markAllRead, markRead, topicsReadOn, WEEK } from '../news/store'
import { useEdition } from '../news/useEdition'
import { useSubjects } from '../news/useSubjects'
import {
  matchesKeywords,
  saveInterests,
  toggleFavorite,
  useFavorites,
  useInterests,
  useSources,
  useTopicSettings,
  type Favorite,
} from '../settings/settings'
import { PAGE, SubjectCards } from '../subjects/SubjectCards'
import { SubjectPage } from '../subjects/SubjectPage'
import { sourceAndDate } from '../subjects/text'
import { Card, Icon, PageTitle, ui } from '../ui/components'
import { SourcesEditor } from '../ui/SourcesEditor'
import { TabBar, type Tab } from '../ui/TabBar'
import { TopicsEditor } from '../ui/TopicsEditor'


const INTERESTS = 'interets'
const FAVORITES = 'favoris'

const VIEWS = [
  { id: 'semaine', name: 'Semaine' },
  { id: 'mois', name: 'Mois' },
  { id: 'themes', name: 'Thèmes' },
] as const

/**
 * Page News (spec V3) : les sujets de la semaine, ceux du mois vus par plusieurs articles, ou les titres
 * thème par thème. Tout tient dans l'adresse : le bouton Retour du téléphone referme une fiche.
 */
export function NewsPage() {
  const today = useToday()
  const { status, refresh, complete } = useEdition(today)
  const editions = useLiveQuery(() => db.editions.toArray(), [])
  const topicsRead = useLiveQuery(() => topicsReadOn(db, today), [today])
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const view = VIEWS.find((v) => v.id === params.get('vue'))?.id ?? (params.has('onglet') ? 'themes' : 'semaine')
  const subjects = useSubjects(view === 'mois' ? KEEP_DAYS : WEEK)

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
        {managing === 'sources' ? <SourcesEditor /> : <TopicsEditor />}
      </>
    )
  }

  const link = params.get('sujet')
  if (link) {
    const subject = subjects?.find((s) => s.articles.some((a) => a.link === link))
    if (!subjects) return null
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
          <ThemesView onManage={() => setParams({ vue: view, regler: 'themes' })} />
        ) : (
          shown &&
          (shown.length > 0 ? (
            <SubjectCards
              subjects={shown}
              count={count}
              onMore={() => setParams({ vue: view, nombre: String(count + PAGE) }, { replace: true })}
              linkTo={(s) => `?${new URLSearchParams({ vue: view, sujet: s.lead.link })}`}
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

function emptyText(view: 'semaine' | 'mois', loading: boolean): string {
  if (loading) return 'Les sujets arrivent…'
  return view === 'mois' ? 'Aucun sujet n’a encore réuni deux articles ce mois-ci.' : 'Pas de sujet cette semaine dans les thèmes et les sources que tu as choisis.'
}

/** Onglet « Thèmes » : les titres par thème suivi, puis « Mes intérêts » et « Favoris ». */
function ThemesView({ onManage }: { onManage: () => void }) {
  const recent = useLiveQuery(() => headlinesSince(db, WEEK), [])
  const topics = useTopicSettings()
  const sources = useSources()
  const interests = useInterests()
  const favorites = useFavorites()
  const [params, setParams] = useSearchParams()
  if (!recent || !topics || !sources || !interests || !favorites) return null

  const followed = topics.filter((t) => t.followed && isCovered(t.id, sources))
  const byTopic = new Map(followed.map((t) => [t.id, recent.filter((h) => h.topic === t.id && matchesKeywords(`${h.title} ${h.summary}`, t.keywords))]))
  const interesting = interests.length === 0 ? [] : uniqueByLink(recent.filter((h) => matchesKeywords(`${h.title} ${h.summary}`, interests)))
  const unread = (list: StoredHeadline[]) => list.filter((h) => !h.read).length

  const tabs: Tab[] = [
    ...followed.map((t) => ({ id: t.id, name: t.name, unread: unread(byTopic.get(t.id) ?? []) })),
    { id: INTERESTS, name: 'Mes intérêts', unread: unread(interesting) },
    { id: FAVORITES, name: 'Favoris', unread: 0 },
  ]
  const current = tabs.find((t) => t.id === params.get('onglet')) ?? tabs[0]
  const select = (id: string) => setParams({ vue: 'themes', onglet: id }, { replace: true })
  const favoriteLinks = new Set(favorites.map((f) => f.link))

  let panel: ReactNode
  if (current?.id === FAVORITES) panel = <FavoritesPanel favorites={favorites} />
  else if (current?.id === INTERESTS) panel = <InterestsPanel interests={interests} headlines={interesting} favoriteLinks={favoriteLinks} />
  else if (current) panel = <HeadlineList key={current.id} headlines={byTopic.get(current.id) ?? []} favoriteLinks={favoriteLinks} empty="Pas de titre cette semaine." />

  return (
    <>
      <TabBar label="Thèmes" panelId="panneau-news" tabs={tabs} current={current?.id} onSelect={select} />
      <Swipe tabs={tabs} current={current?.id} onSelect={select}>
        <div role="tabpanel" id="panneau-news" aria-label={current?.name}>
          {panel}
        </div>
      </Swipe>
      <button type="button" onClick={onManage} className={`${ui.onPage} mt-2.5 min-h-14 w-full rounded-[20px] text-lg`}>
        Choisir mes thèmes
      </button>
    </>
  )
}

/** Un article présent dans plusieurs sujets n'apparaît qu'une fois. */
function uniqueByLink(headlines: StoredHeadline[]): StoredHeadline[] {
  const seen = new Set<string>()
  return headlines.filter((h) => !seen.has(h.link) && seen.add(h.link))
}

/** Sur téléphone, glisser le doigt vers la gauche ou la droite change d'onglet. */
function Swipe({ tabs, current, onSelect, children }: { tabs: Tab[]; current?: string; onSelect: (id: string) => void; children: ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return (
    <div
      onTouchStart={(e) => {
        const t = e.touches[0]
        start.current = t ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0]
        const from = start.current
        start.current = null
        if (!t || !from) return
        const dx = t.clientX - from.x
        if (Math.abs(dx) < 70 || Math.abs(t.clientY - from.y) > 50) return
        const i = tabs.findIndex((tab) => tab.id === current)
        const next = tabs[i + (dx < 0 ? 1 : -1)]
        if (next) onSelect(next.id)
      }}
    >
      {children}
    </div>
  )
}

function HeadlineList({ headlines, favoriteLinks, empty }: { headlines: StoredHeadline[]; favoriteLinks: Set<string>; empty: string }) {
  const [all, setAll] = useState(false)
  const shown = all ? headlines : headlines.slice(0, EDITION_SIZE)
  const unread = headlines.filter((h) => !h.read)
  return (
    <Card>
      {headlines.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((h) => (
            <HeadlineItem key={h.id} headline={h} read={h.read} favorite={favoriteLinks.has(h.link)} topic={h.topic} meta={sourceAndDate(h)} summary={h.summary} />
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {headlines.length > EDITION_SIZE && (
          <button type="button" onClick={() => setAll(!all)} className={ui.link}>
            {all ? 'Réduire' : `Voir plus (${headlines.length - EDITION_SIZE})`}
          </button>
        )}
        {unread.length > 0 && (
          <button type="button" onClick={() => void markAllRead(db, unread, dayOf())} className={ui.link}>
            Tout marquer comme lu
          </button>
        )}
      </div>
    </Card>
  )
}

function HeadlineItem({ headline, read, favorite, topic, meta, summary }: { headline: Headline | Favorite; read: boolean; favorite: boolean; topic?: string; meta: string; summary?: string }) {
  return (
    <li className="flex items-start gap-2 py-2">
      <a
        href={headline.link}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => void markRead(db, headline.link, topic, dayOf())}
        className={`block min-w-0 flex-1 rounded-lg hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${read ? 'opacity-60' : ''}`}
      >
        <span className="font-semibold">{headline.title}</span>
        <span className="mt-0.5 block text-xs text-muted">{meta}</span>
        {summary && <span className="mt-1 line-clamp-2 block text-sm text-muted">{summary}</span>}
      </a>
      <button
        type="button"
        onClick={() => void toggleFavorite(db, headline)}
        aria-pressed={favorite}
        aria-label={favorite ? `Retirer « ${headline.title} » des favoris` : `Mettre « ${headline.title} » en favori`}
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-surface-2 ${favorite ? 'text-accent-ink' : 'text-muted'}`}
      >
        <Icon name="star" filled={favorite} />
      </button>
    </li>
  )
}

function InterestsPanel({ interests, headlines, favoriteLinks }: { interests: string[]; headlines: StoredHeadline[]; favoriteLinks: Set<string> }) {
  const [value, setValue] = useState('')
  const add = () => {
    if (!value.trim() || interests.length >= 20) return
    void saveInterests(db, [...interests, value.trim().slice(0, 40)])
    setValue('')
  }
  return (
    <div className="space-y-3">
      <Card>
        <p className="mb-2 text-sm text-muted">Les titres de tous les sujets qui contiennent un de ces mots, sans tenir compte des accents ni des majuscules.</p>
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
      {interests.length > 0 && <HeadlineList headlines={headlines} favoriteLinks={favoriteLinks} empty="Aucun titre de la semaine ne parle de tes intérêts." />}
    </div>
  )
}

function FavoritesPanel({ favorites }: { favorites: Favorite[] }) {
  return (
    <Card>
      {favorites.length === 0 ? (
        <p className="text-sm text-muted">Touche l’étoile d’un titre pour le garder ici. Les favoris restent jusqu’à ce que tu les retires.</p>
      ) : (
        <ul className="divide-y divide-line">
          {favorites.map((f) => (
            <HeadlineItem key={f.link} headline={f} read={false} favorite meta={sourceAndDate(f)} />
          ))}
        </ul>
      )}
    </Card>
  )
}
