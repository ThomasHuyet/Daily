/**
 * Compte les appels par visiteur sur une fenêtre de temps.
 * Le compte vit dans la mémoire du serveur : il repart de zéro quand Vercel en démarre un autre.
 * Il freine un abus simple, il n'arrête pas une attaque répartie.
 */
const MAX_VISITORS = 5_000

export function rateLimiter(max: number, windowMs: number) {
  const visitors = new Map<string, { count: number; until: number }>()
  return (visitor: string, now = Date.now()): boolean => {
    const current = visitors.get(visitor)
    if (current && current.until > now) return ++current.count <= max
    // Les visiteurs les plus anciens sortent en premier, pour que la mémoire reste bornée.
    visitors.delete(visitor)
    if (visitors.size >= MAX_VISITORS) visitors.delete(visitors.keys().next().value ?? '')
    visitors.set(visitor, { count: 1, until: now + windowMs })
    return true
  }
}
