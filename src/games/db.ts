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
import type { Day } from '../lib/days'
import type { Headline } from '../news/headline'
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

/** Un titre de news gardé 7 jours, pour la newsletter et le compte des non-lus. */
export interface StoredHeadline extends Headline {
  /** `<sujet>:<lien>` : un même article n'est stocké qu'une fois par sujet. */
  id: string
  topic: string
  /** Jour local où l'app l'a reçu. */
  day: Day
  read: boolean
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
  return db
}

/** La base utilisée par l'app. Les tests ouvrent la leur avec `openDb`. */
export const db = openDb()
