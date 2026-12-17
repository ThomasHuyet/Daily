import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, type StoredHeadline } from '../games/db'
import { useToday } from '../lib/useToday'
import { EDITION_SIZE } from '../news/edition'
import { FEEDS, type Topic } from '../news/sources'
import { lastDayHeadlines, markRead } from '../news/store'
import { useEdition } from '../news/useEdition'
import { matchesKeywords, useTopicSettings, type TopicSetting } from '../settings/settings'
import { Card, Icon, PageTitle, ui } from '../ui/components'
import { TopicsEditor } from '../ui/TopicsEditor'

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function NewsPage() {
  const today = useToday()
  const { status, refresh } = useEdition(today)
  const recent = useLiveQuery(() => lastDayHeadlines(db), [])
  const editions = useLiveQuery(() => db.editions.toArray(), [])
  const topics = useTopicSettings()
  const [managing, setManaging] = useState(false)

  if (FEEDS.length === 0) {
    return (
      <>
        <PageTitle subtitle="Les titres du jour, par sujet.">News</PageTitle>
        <Card className="p-4 text-muted">Aucun média n’est encore branché : ils seront ajoutés après vérification de leurs conditions d’utilisation.</Card>
      </>
    )
  }

  const failed = [...new Set((editions ?? []).flatMap((e) => e.failed))]

  const manage = (
    <button type="button" className={ui.secondary} onClick={() => setManaging(!managing)} aria-pressed={managing}>
      <Icon name={managing ? 'check' : 'edit'} size={18} />
      {managing ? 'Terminé' : 'Gérer'}
    </button>
  )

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

  return (
    <>
      <PageTitle subtitle="Les titres des dernières 24 h" action={manage}>
        News
      </PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => void refresh()} disabled={status === 'loading'} className={ui.link}>
          {status === 'loading' ? 'Chargement…' : 'Actualiser'}
        </button>
        {status === 'error' && <span className="text-danger">Impossible de joindre le serveur des news. Les titres déjà reçus restent affichés.</span>}
        {failed.length > 0 && status !== 'error' && <span className="text-muted">Flux indisponible : {failed.join(', ')}.</span>}
      </div>
      <div className="space-y-4">
        {(topics ?? [])
          .filter((t) => t.followed)
          .map((topic) => (
            <TopicSection key={topic.id} topic={topic} headlines={(recent ?? []).filter((h) => h.topic === topic.id && matchesKeywords(`${h.title} ${h.summary}`, topic.keywords))} />
          ))}
      </div>
    </>
  )
}

function TopicSection({ topic, headlines }: { topic: Topic & TopicSetting; headlines: StoredHeadline[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? headlines : headlines.slice(0, EDITION_SIZE)
  return (
    <Card>
      <h2 className="mb-2 text-lg font-bold">
        {topic.name}
        {topic.keywords.length > 0 && <span className="ml-2 text-xs font-normal text-muted">filtré : {topic.keywords.join(', ')}</span>}
      </h2>
      {headlines.length === 0 ? (
        <p className="text-sm text-muted">Pas de titre dans les dernières 24 h.</p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((h) => (
            <li key={h.id} className={`py-2 ${h.read ? 'opacity-50' : ''}`}>
              <a href={h.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, h.id)} className="block rounded-lg hover:text-accent-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none">
                <span className="font-semibold">{h.title}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {h.source} · {time.format(new Date(h.publishedAt))} · {h.lang.toUpperCase()}
                </span>
                {h.summary && <span className="mt-1 line-clamp-2 block text-sm text-muted">{h.summary}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      {headlines.length > EDITION_SIZE && (
        <button type="button" onClick={() => setAll(!all)} className={`mt-2 ${ui.link}`}>
          {all ? 'Réduire' : `Tout voir (${headlines.length})`}
        </button>
      )}
    </Card>
  )
}
