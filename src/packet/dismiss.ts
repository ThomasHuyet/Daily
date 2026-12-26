import type { DailyDB } from '../games/db'
import { itemOf, loadDismissed, saveDismissed, type DismissedItem } from '../news/dismissed'
import { isCovered } from '../news/sources'
import type { Subject } from '../news/subjects'
import { loadSources, loadTopicSettings, saveSources } from '../settings/settings'
import { loadPacket, preparePacket, restorePacket, type Packet } from './store'

/** Ce qu'il faut pour annuler : la carte écartée, et le paquet du jour tel qu'il était. */
export interface Dismissal {
  item: DismissedItem
  packet: Packet | null
}

/** Écarte une carte tout de suite, sans raison ; `explain` précise ensuite. Dans le paquet du jour, une autre la remplace. */
export async function dismiss(db: DailyDB, subject: Subject, now = new Date()): Promise<Dismissal> {
  const item = itemOf(subject, now)
  const packet = await loadPacket(db)
  await db.transaction('rw', db.settings, async () => {
    await saveDismissed(db, [item, ...(await loadDismissed(db)).filter((d) => d.link !== item.link)])
  })
  await refill(db, now)
  return { item, packet }
}

/**
 * Enregistre la raison. « Ce média » le retire des sources : il se remet là, ou avec « Remettre ».
 * Renvoie les thèmes suivis qui n'ont plus aucune source.
 */
export async function explain(db: DailyDB, item: DismissedItem, reason: 'sujet' | 'media', now = new Date()): Promise<string[]> {
  let orphans: string[] = []
  await db.transaction('rw', db.settings, db.editions, async () => {
    await saveDismissed(db, (await loadDismissed(db)).map((d) => (d.link === item.link ? { ...d, reason } : d)))
    if (reason !== 'media') return
    const before = await loadSources(db)
    const after = before.filter((s) => s !== item.source)
    orphans = (await loadTopicSettings(db)).filter((t) => t.followed && isCovered(t.id, before) && !isCovered(t.id, after)).map((t) => t.name)
    await saveSources(db, after)
  })
  await refill(db, now)
  return orphans
}

/** Remet une carte écartée, avec son média s'il avait été retiré par ce bouton. */
export async function restore(db: DailyDB, link: string, packet: Packet | null = null): Promise<void> {
  await db.transaction('rw', db.settings, db.editions, async () => {
    const items = await loadDismissed(db)
    const item = items.find((d) => d.link === link)
    if (!item) return
    if (item.reason === 'media') {
      const sources = await loadSources(db)
      if (!sources.includes(item.source)) await saveSources(db, [...sources, item.source])
    }
    // Un média remis l'est pour toutes les cartes écartées à cause de lui : elles redeviennent de simples cartes écartées.
    await saveDismissed(
      db,
      items.filter((d) => d !== item).map((d) => (item.reason === 'media' && d.reason === 'media' && d.source === item.source ? { ...d, reason: 'carte' } : d)),
    )
    if (packet) await restorePacket(db, packet)
  })
}

/** Remplace la carte partie dans le paquet affiché, même si c'est celui de la veille (hors ligne). */
async function refill(db: DailyDB, now: Date): Promise<void> {
  const packet = await loadPacket(db)
  if (packet) await preparePacket(db, packet.day, now)
}
