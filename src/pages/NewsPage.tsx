import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, type StoredHeadline } from '../games/db'
import { useToday } from '../lib/useToday'
import { EDITION_SIZE } from '../news/edition'
import { FEEDS, type Topic } from '../news/sources'
import { lastDayHeadlines, markRead } from '../news/store'
import { useEdition } from '../news/useEdition'
import { matchesKeywords, useTopicSettings, type TopicSetting } from '../settings/settings'
import { Card, PageTitle } from '../ui/components'

const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function NewsPage() {
  const today = useToday()
  const { status, refresh } = useEdition(today)
  const recent = useLiveQuery(() => lastDayHeadlines(db), [])
  const editions = useLiveQuery(() => db.editions.toArray(), [])
  const topics = useTopicSettings()

  if (FEEDS.length === 0) {
    return (
      <>
        <PageTitle subtitle="Les titres du jour, par sujet.">News</PageTitle>
        <Card className="text-slate-400">Aucun média n’est encore branché : ils seront ajoutés après vérification de leurs conditions d’utilisation.</Card>
      </>
    )
  }

  const failed = [...new Set((editions ?? []).flatMap((e) => e.failed))]

  return (
    <>
      <PageTitle subtitle="Les titres des dernières 24 h, par sujet. L’article s’ouvre sur le site du média.">News</PageTitle>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <button type="button" onClick={() => void refresh()} disabled={status === 'loading'} className="text-amber-400 hover:underline disabled:text-slate-500">
          {status === 'loading' ? 'Chargement…' : 'Actualiser'}
        </button>
        {status === 'error' && <span className="text-red-400">Impossible de joindre le serveur des news. Les titres déjà reçus restent affichés.</span>}
        {failed.length > 0 && status !== 'error' && <span className="text-slate-500">Flux indisponible : {failed.join(', ')}.</span>}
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
      <h2 className="mb-2 font-semibold">
        {topic.name}
        {topic.keywords.length > 0 && <span className="ml-2 text-xs font-normal text-slate-400">filtré : {topic.keywords.join(', ')}</span>}
      </h2>
      {headlines.length === 0 ? (
        <p className="text-sm text-slate-500">Pas de titre dans les dernières 24 h.</p>
      ) : (
        <ul className="divide-y divide-slate-700">
          {shown.map((h) => (
            <li key={h.id} className={`py-2 ${h.read ? 'opacity-50' : ''}`}>
              <a href={h.link} target="_blank" rel="noopener noreferrer" onClick={() => void markRead(db, h.id)} className="block hover:text-amber-300">
                <span className="font-medium">{h.title}</span>
                <span className="mt-0.5 block text-xs text-slate-400">
                  {h.source} · {time.format(new Date(h.publishedAt))} · {h.lang.toUpperCase()}
                </span>
                {h.summary && <span className="mt-1 line-clamp-2 block text-sm text-slate-400">{h.summary}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      {headlines.length > EDITION_SIZE && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-sm text-amber-400 hover:underline">
          {all ? 'Réduire' : `Tout voir (${headlines.length})`}
        </button>
      )}
    </Card>
  )
}
