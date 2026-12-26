/**
 * Base locale de l'app (IndexedDB, via Dexie).
 *
 * Dans `stores`, on ne déclare que la clé primaire (premier nom) et les champs
 * sur lesquels on cherche ou trie (les index). Les autres champs sont stockés
 * sans être déclarés.
 *
 * Changer cette structure plus tard = ajouter `db.version(2)` avec une fonction
 * de migration, sans jamais modifier les versions précédentes.
 */
import { Dexie, type EntityTable } from 'dexie'
import { dayOf, type Day } from '../lib/days'
import type { Headline } from '../news/headline'
import { ADDED_SOURCES, DEFAULT_SOURCES, LATER_SOURCES, LATEST_SOURCES } from '../news/sources'
import { DEFAULT_GAMES, type Game } from './catalog'
import type { Score } from './result'

/** Un jeu ouvert un jour donné. Une seule entrée par jeu et par jour. */
export interface Play {
  /** `<jour>:<jeu>`, ex. « 2026-12-17:wordle ». */
  id: string
  gameId: string
  day: Day
  /** Instant de la première ouverture ce jour-là (ISO 8601). */
  openedAt: string
  /** Texte collé depuis le bouton Partager du jeu, s'il y en a un. */
  result?: string
  /** Score lu dans le résultat, si le format du jeu est reconnu. */
  score?: Score
}

/** Liste de jeux d'un jour : c'est elle qui dit si le jour est bouclé, pas la liste actuelle (voir games/dayLists.ts). */
export interface DayList {
  day: Day
  gameIds: string[]
}

/** Un titre de news gardé 31 jours, pour les pages Semaine et Mois. */
export interface StoredHeadline extends Headline {
  /** `<sujet>:<lien>` : un même article n'est stocké qu'une fois par sujet. */
  id: string
  topic: string
  /** Jour local où l'app l'a reçu. */
  day: Day
  read: boolean
  /** Jour où l'article a été lu dans ce sujet, pour le compteur de la page Aujourd'hui. Absent s'il a été lu ailleurs. */
  readDay?: Day
}

/** Dernière lecture des flux d'un sujet : une édition par jour, préparée à la première ouverture. */
export interface Edition {
  topic: string
  day: Day
  fetchedAt: string
  /** Médias dont le flux n'a pas pu être lu cette fois-là. */
  failed: string[]
}

/** Un réglage : liste des jeux, sujets suivis… (voir src/settings/settings.ts). */
export interface SettingEntry {
  key: string
  value: unknown
}

export type DailyDB = Dexie & {
  settings: EntityTable<SettingEntry, 'key'>
  plays: EntityTable<Play, 'id'>
  days: EntityTable<DayList, 'day'>
  headlines: EntityTable<StoredHeadline, 'id'>
  editions: EntityTable<Edition, 'topic'>
}

export function openDb(name = 'daily'): DailyDB {
  const db = new Dexie(name) as DailyDB
  db.version(1).stores({
    plays: 'id, day, gameId',
  })
  // Version 2 : ajoute les news. Les jeux joués de la version 1 sont gardés tels quels.
  db.version(2).stores({
    headlines: 'id, topic, publishedAt',
    editions: 'topic',
  })
  // Version 3 : ajoute les réglages. Sans réglage enregistré, l'app garde ses listes par défaut.
  db.version(3).stores({
    settings: 'key',
  })
  // Version 4 : ajoute la liste de jeux de chaque jour. Les anciennes listes sont inconnues :
  // les jours passés ne sont pas repris, seul le jour de la mise à jour l'est.
  db.version(4)
    .stores({ days: 'day' })
    .upgrade(async (tx) => {
      const day = dayOf()
      if ((await tx.table('plays').where('day').equals(day).count()) === 0) return
      const games = ((await tx.table('settings').get('games')) as { value: Game[] } | undefined)?.value ?? DEFAULT_GAMES
      await tx.table('days').put({ day, gameIds: games.map((g) => g.id) })
    })
  // Version 5 : ajoute le choix des médias. Un appareil qui lisait déjà des news garde les médias par défaut ;
  // vider `editions` fait lire les nouveaux médias dès l'ouverture. Rien d'autre ne change.
  db.version(5).upgrade(async (tx) => {
    if ((await tx.table('editions').count()) === 0) return
    await tx.table('settings').put({ key: 'sources', value: [...DEFAULT_SOURCES] })
    await tx.table('editions').clear()
  })
  // Version 6 : ajoute les médias ouverts du 26/12/2026 au choix déjà enregistré. Rien d'autre ne change.
  db.version(6).upgrade(async (tx) => {
    const saved = ((await tx.table('settings').get('sources')) as { value: unknown } | undefined)?.value
    if (Array.isArray(saved)) await tx.table('settings').put({ key: 'sources', value: [...new Set([...saved, ...ADDED_SOURCES])] })
    await tx.table('editions').clear()
  })
  // Version 7 : même chose pour JusticeInfo et La Quadrature du Net. Un choix vide (tout décoché) reste vide.
  db.version(7).upgrade(async (tx) => {
    const saved = ((await tx.table('settings').get('sources')) as { value: unknown } | undefined)?.value
    if (Array.isArray(saved) && saved.length > 0) await tx.table('settings').put({ key: 'sources', value: [...new Set([...saved, ...LATER_SOURCES])] })
    await tx.table('editions').clear()
  })
  // Version 8 : même chose pour SciDev.Net et Service Public.
  db.version(8).upgrade(async (tx) => {
    const saved = ((await tx.table('settings').get('sources')) as { value: unknown } | undefined)?.value
    if (Array.isArray(saved) && saved.length > 0) await tx.table('settings').put({ key: 'sources', value: [...new Set([...saved, ...LATEST_SOURCES])] })
    await tx.table('editions').clear()
  })
  return db
}

/** La base utilisée par l'app. Les tests ouvrent la leur avec `openDb`. */
export const db = openDb()
