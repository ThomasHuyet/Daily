import { z } from 'zod'
import { MAX_POINT_LENGTH, MAX_POINTS } from './points.js'

/** Un titre tel que la fonction serveur le renvoie à l'app. */
export const headlineSchema = z.object({
  title: z.string().min(1).max(300),
  link: z.url({ protocol: /^https?$/ }),
  summary: z.string().max(400),
  /** ISO 8601. */
  publishedAt: z.iso.datetime({ offset: true }),
  source: z.string().min(1).max(80),
  lang: z.enum(['fr', 'en']),
  /** Auteur, quand le flux le donne : les licences Creative Commons demandent de le citer. */
  author: z.string().max(120).optional(),
  /** Phrases « L'essentiel » du média, mot pour mot, sans celles qui répètent l'introduction. */
  points: z.array(z.string().min(1).max(MAX_POINT_LENGTH)).max(MAX_POINTS).optional(),
  /** Vrai pour un article d'un flux ajouté par l'utilisateur (« Ton flux »). Posé par l'app, jamais par le serveur. */
  own: z.boolean().optional(),
})
export type Headline = z.infer<typeof headlineSchema>

export const newsResponseSchema = z.object({
  topic: z.string(),
  headlines: z.array(headlineSchema).max(500),
  /** Médias dont le flux n'a pas pu être lu, pour l'afficher sans tout bloquer. */
  failed: z.array(z.string()),
})
export type NewsResponse = z.infer<typeof newsResponseSchema>

/** Réponse de la fonction serveur pour un flux ajouté par l'utilisateur. */
export const feedResponseSchema = z.object({
  /** Nom que le flux se donne, vide s'il n'en a pas. */
  name: z.string().max(80),
  headlines: z.array(headlineSchema).max(100),
})
export type FeedResponse = z.infer<typeof feedResponseSchema>

/** Raisons d'un échec, que l'app traduit en phrase. */
export const feedErrorSchema = z.object({
  error: z.enum(['adresse', 'introuvable', 'refus', 'trop-lourd', 'page', 'trop-d-appels', 'code']),
})
export type FeedError = z.infer<typeof feedErrorSchema>['error']
