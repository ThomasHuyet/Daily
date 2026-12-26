import { CATALOG, type Game } from '../games/catalog'
import type { DailyDB } from '../games/db'
import { MAX_THEMES, MIN_THEMES, themesOf } from '../news/profiles'
import { chooseProfile } from '../packet/profile'
import { loadGames, loadProfile, loadSources, saveGames, saveSources } from '../settings/settings'

/** Réponses aux trois questions de la première visite. */
export interface Answers {
  /** Vide : un peu de tout. Sinon, de MIN_THEMES à MAX_THEMES thèmes. */
  topics: string[]
  sources: string[]
  gameIds: string[]
}

/** Vrai sur un appareil qui n'a encore rien : ni jeu joué, ni news, ni réglage. Quelqu'un qui utilise déjà Daily ne voit pas les questions. */
export async function isFirstVisit(db: DailyDB): Promise<boolean> {
  const counts = await Promise.all([db.settings.count(), db.plays.count(), db.headlines.count()])
  return counts.every((n) => n === 0)
}

/** Réglages actuels, comme réponses de départ. */
export async function loadAnswers(db: DailyDB): Promise<Answers> {
  const [profile, sources, games] = await Promise.all([loadProfile(db), loadSources(db), loadGames(db)])
  return { topics: themesOf(profile).slice(0, MAX_THEMES), sources, gameIds: games.map((g) => g.id) }
}

/** Un ou deux thèmes ne suffisent pas à remplir un paquet varié. */
export const missingTopics = (topics: readonly string[]) => (topics.length === 0 ? 0 : Math.max(0, MIN_THEMES - topics.length))

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v) => b.includes(v))

/** Fin des questions, répondues ou passées. Seul ce qui a changé est enregistré ; le reste garde les choix par défaut de l'app. */
export async function finishWelcome(db: DailyDB, answers?: Answers): Promise<void> {
  if (answers) {
    const before = await loadAnswers(db)
    if (!same(before.sources, answers.sources)) await saveSources(db, answers.sources)
    if (!same(before.gameIds, answers.gameIds)) {
      const games = await loadGames(db)
      const added = CATALOG.filter((g: Game) => answers.gameIds.includes(g.id) && !games.some((old) => old.id === g.id))
      await saveGames(db, [...games.filter((g) => answers.gameIds.includes(g.id)), ...added])
    }
    if (!same(before.topics, answers.topics) && missingTopics(answers.topics) === 0) await chooseProfile(db, { profiles: [], topics: answers.topics })
  }
  await db.settings.put({ key: 'welcome', value: true })
}
