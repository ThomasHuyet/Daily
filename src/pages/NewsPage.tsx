import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { db, type StoredHeadline } from '../games/db'
import { dayOf } from '../lib/days'
import { useToday } from '../lib/useToday'
import { EDITION_SIZE } from '../news/edition'
import type { Headline } from '../news/headline'
import { FEEDS } from '../news/sources'
import { lastDayHeadlines, markAllRead, markRead } from '../news/store'
import { useEdition } from '../news/useEdition'
import {
  matchesKeywords,
  saveInterests,
  toggleFavorite,
  useFavorites,
  useInterests,
  useTopicSettings,
  type Favorite,
} from '../settings/settings'
import { Card, Icon, PageTitle, ui } from '../ui/components'
import { TopicsEditor } from '../ui/TopicsEditor'

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

const INTERESTS = 'interets'
const FAVORITES = 'favoris'

interface Tab {
  id: string
  name: string
  unread: number
}

/** Page News (spec V2) : un onglet par sujet suivi, puis « Mes intérêts » et « Favoris ». */
export function NewsPage() {
  const today = useToday()
  const { status, refresh } = useEdition(today)
  const recent = useLiveQuery(() => lastDayHeadlines(db), [])
  const editions = useLiveQuery(() => db.editions.toArray(), [])
  const topics = useTopicSettings()
  const interests = useInterests()
  const favorites = useFavorites()
  const [managing, setManaging] = useState(false)
  const [params, setParams] = useSearchParams()

  const manage = (
    <button type="button" className={ui.secondary} onClick={() => setManaging(!managing)} aria-pressed={managing}>
      <Icon name={managing ? 'check' : 'edit'} size={18} />
      {managing ? 'Terminé' : 'Gérer'}
    </button>
  )

  if (FEEDS.length === 0) {
    return (
      <>
        <PageTitle subtitle="Les titres du jour, par sujet.">News</PageTitle>
        <Card className="p-4 text-muted">Aucun média n’est encore branché : ils seront ajoutés après vérification de leurs conditions d’utilisation.</Card>
      </>
    )
  }

  if (managing) {
    return (
      <>
        <PageTitle subtitle="Tes sujets" action={manage}>
          News
        </PageTitle>
        <TopicsEditor />
      </>
    )
  }

  if (!recent || !topics || !interests || !favorites) return null

  const followed = topics.filter((t) => t.followed)
  const byTopic = new Map(followed.map((t) => [t.id, recent.filter((h) => h.topic === t.id && matchesKeywords(`${h.title} ${h.summary}`, t.keywords))]))
  const interesting = interests.length === 0 ? [] : uniqueByLink(recent.filter((h) => matchesKeywords(`${h.title} ${h.summary}`, interests)))
  const unread = (list: StoredHeadline[]) => list.filter((h) => !h.read).length

  const tabs: Tab[] = [
    ...followed.map((t) => ({ id: t.id, name: t.name, unread: unread(byTopic.get(t.id) ?? []) })),
    { id: INTERESTS, name: 'Mes intérêts', unread: unread(interesting) },
    { id: FAVORITES, name: 'Favoris', unread: 0 },
  ]
  const current = tabs.find((t) => t.id === params.get('onglet')) ?? tabs[0]
  const select = (id: string) => setParams({ onglet: id }, { replace: true })
  const failed = [...new Set((editions ?? []).flatMap((e) => e.failed))]
  const favoriteLinks = new Set(favorites.map((f) => f.link))

  let panel: ReactNode
  if (current?.id === FAVORITES) panel = <FavoritesPanel favorites={favorites} />
  else if (current?.id === INTERESTS) panel = <InterestsPanel interests={interests} headlines={interesting} favoriteLinks={favoriteLinks} />
  else if (current) panel = <HeadlineList key={current.id} headlines={byTopic.get(current.id) ?? []} favoriteLinks={favoriteLinks} empty="Pas de titre dans les dernières 24 h." />

  return (
    <>
      <PageTitle subtitle="Les titres des dernières 24 h" action={manage}>
        News
      </PageTitle>
      <TabBar tabs={tabs} current={current?.id} onSelect={select} />
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => void refresh()} disabled={status === 'loading'} className={`inline-flex items-center gap-1 ${ui.link}`}>
          <Icon name="refresh" size={16} />
          {status === 'loading' ? 'Chargement…' : 'Actualiser'}
        </button>
        {status === 'error' && <span className="text-danger">Impossible de joindre le serveur des news. Les titres déjà reçus restent affichés.</span>}
        {failed.length > 0 && status !== 'error' && <span className="text-muted">Flux indisponible : {failed.join(', ')}.</span>}
      </div>
      <Swipe tabs={tabs} current={current?.id} onSelect={select}>
        <div role="tabpanel" id="panneau-news" aria-label={current?.name}>
          {panel}
        </div>
      </Swipe>
    </>
  )
}

/** Un article présent dans plusieurs sujets n'apparaît qu'une fois. */
function uniqueByLink(headlines: StoredHeadline[]): StoredHeadline[] {
  const seen = new Set<string>()
  return headlines.filter((h) => !seen.has(h.link) && seen.add(h.link))
}

function TabBar({ tabs, current, onSelect }: { tabs: Tab[]; current?: string; onSelect: (id: string) => void }) {
  const bar = useRef<HTMLDivElement>(null)
  // L'onglet ouvert reste visible dans la barre, même s'il est loin à droite.
  useEffect(() => {
    const active = bar.current?.querySelector<HTMLElement>('[aria-selected="true"]')
    const container = bar.current
    if (active && container) container.scrollTo({ left: active.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' })
  }, [current])
  return (
    <div ref={bar} role="tablist" aria-label="Sujets" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {tabs.map((tab) => {
        const active = tab.id === current
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls="panneau-news"
            onClick={() => onSelect(tab.id)}
            className={`relative min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${active ? 'bg-accent text-on-accent' : 'bg-surface-2 text-fg hover:bg-line'}`}
          >
            {tab.name}
            {tab.unread > 0 && (
              <span className={`ml-2 inline-block size-2 rounded-full align-middle ${active ? 'bg-on-accent' : 'bg-mint'}`} aria-label={`${tab.unread} non lus`} />
            )}
          </button>
        )
      })}
    </div>
  )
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
            <HeadlineItem key={h.id} headline={h} read={h.read} favorite={favoriteLinks.has(h.link)} topic={h.topic} meta={`${h.source} · ${time.format(new Date(h.publishedAt))} · ${h.lang.toUpperCase()}`} summary={h.summary} />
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
      {interests.length > 0 && <HeadlineList headlines={headlines} favoriteLinks={favoriteLinks} empty="Aucun titre des dernières 24 h ne parle de tes intérêts." />}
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
            <HeadlineItem key={f.link} headline={f} read={false} favorite meta={`${f.source} · ${date.format(new Date(f.publishedAt))} · ${f.lang.toUpperCase()}`} />
          ))}
        </ul>
      )}
    </Card>
  )
}
