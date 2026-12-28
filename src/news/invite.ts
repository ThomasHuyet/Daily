import { createHash, timingSafeEqual } from 'node:crypto'

const digest = (value: string) => createHash('sha256').update(value).digest()

/**
 * Compare le code donné à celui des réglages Vercel. Sans code dans les réglages, tout est refusé :
 * un oubli ferme la fonction, il ne l'ouvre pas. La durée de la comparaison ne révèle rien du code.
 */
export const isInvited = (given: string, expected: string | undefined): boolean => Boolean(expected?.trim()) && timingSafeEqual(digest(given.trim()), digest(expected!.trim()))
