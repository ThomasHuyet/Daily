import type { DailyDB } from '../games/db'
import type { ProfileChoice } from '../news/profiles'
import { themesOf } from '../news/profiles'
import { loadTopicSettings, saveProfile, saveTopicSettings } from '../settings/settings'
import { clearNews, loadPacket, preparePacket } from './store'

/** Enregistre le profil, suit ses thèmes, et recompose tout de suite le paquet affiché. */
export async function chooseProfile(db: DailyDB, choice: ProfileChoice, now = new Date()): Promise<void> {
  await db.transaction('rw', db.settings, db.headlines, async () => {
    await saveProfile(db, choice)
    const themes = themesOf(choice)
    const topics = await loadTopicSettings(db)
    if (topics.some((t) => themes.includes(t.id) && !t.followed)) await saveTopicSettings(db, topics.map((t) => (themes.includes(t.id) ? { ...t, followed: true } : t)))
    const packet = await loadPacket(db)
    if (!packet) return
    await clearNews(db, packet)
    await preparePacket(db, packet.day, now)
    // Rien à proposer (articles trop anciens, hors ligne) : on garde les cartes d'avant.
    if ((await loadPacket(db))?.news.length === 0) await db.settings.put({ key: 'packet', value: packet })
  })
}
