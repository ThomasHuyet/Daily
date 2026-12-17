/**
 * Base locale de l'app (IndexedDB, via Dexie).
 *
 * Dans `stores`, on ne déclare que la clé primaire (premier nom) et les champs
 * sur lesquels on cherche ou trie (les index). Les autres champs sont stockés
 * sans être déclarés.
 *
 * Changer cette structure plus tard = ajouter `db.version(2)` avec une fonction
 * de migration, sans jamais modifier la version 1.
 */
import { Dexie, type EntityTable } from 'dexie'
import type { Day } from '../lib/days'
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

export type DailyDB = Dexie & {
  plays: EntityTable<Play, 'id'>
}

export function openDb(name = 'daily'): DailyDB {
  const db = new Dexie(name) as DailyDB
  db.version(1).stores({
    plays: 'id, day, gameId',
  })
  return db
}

/** La base utilisée par l'app. Les tests ouvrent la leur avec `openDb`. */
export const db = openDb()
