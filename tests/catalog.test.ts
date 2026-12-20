import { describe, expect, it } from 'vitest'
import { CATALOG, DEFAULT_GAMES } from '../src/games/catalog'
import { parseScore } from '../src/games/result'
import { gamesSchema } from '../src/settings/settings'

describe('catalogue de jeux', () => {
  it('a 20 jeux valides, en https, sans doublon, les 5 de départ en tête', () => {
    expect(CATALOG).toHaveLength(20)
    expect(gamesSchema.safeParse([...CATALOG]).success).toBe(true)
    expect(new Set(CATALOG.map((g) => g.id)).size).toBe(CATALOG.length)
    expect(CATALOG.slice(0, 5)).toEqual(DEFAULT_GAMES)
    for (const game of CATALOG) expect(new URL(game.url).protocol).toBe('https:')
  })
})

// Résultats de partage fictifs, écrits à la main au format supposé de chaque jeu.
describe('scores lus pour les autres jeux', () => {
  it('SUTOM, Worldle, Flagle : essais sur 6, perdu reconnu', () => {
    expect(parseScore('sutom', '#SUTOM #1234 4/6\n\n🟥🟦🟡')).toEqual({ attempts: 4, max: 6 })
    expect(parseScore('sutom', '#SUTOM #1234 -/6')).toEqual({ attempts: null, max: 6 })
    expect(parseScore('worldle', '#Worldle #1234 (17.12.2026) 3/6 (100%)\n🟩🟩🟩🟩🟩🎉')).toEqual({ attempts: 3, max: 6 })
    expect(parseScore('flagle', '#Flagle #1234 (17.12.2026) X/6')).toEqual({ attempts: null, max: 6 })
  })

  it('Cémantix et Contexto : nombre de coups, sans limite', () => {
    expect(parseScore('cemantix', 'J’ai trouvé #cemantix n°1234 en 57 coups !')).toEqual({ attempts: 57, max: null })
    expect(parseScore('contexto', 'I played contexto.me #123 and got it in 25 guesses.')).toEqual({ attempts: 25, max: null })
    expect(parseScore('contexto', 'J’ai joué contexto.me #123 et trouvé en 12 essais.')).toEqual({ attempts: 12, max: null })
  })

  it('Connections : essais si les 4 groupes sont trouvés, perdu sinon', () => {
    const win = 'Connections\nPuzzle #123\n🟨🟨🟨🟨\n🟩🟦🟩🟩\n🟩🟩🟩🟩\n🟦🟦🟦🟦\n🟪🟪🟪🟪'
    expect(parseScore('connections', win)).toEqual({ attempts: 5, max: 7 })
    const lost = 'Connections\nPuzzle #123\n🟨🟨🟨🟨\n🟩🟦🟩🟩\n🟩🟦🟩🟩\n🟦🟩🟦🟦\n🟪🟩🟪🟪'
    expect(parseScore('connections', lost)).toEqual({ attempts: null, max: 7 })
  })

  it("un format inconnu ou modifié ne donne pas de score, sans erreur", () => {
    expect(parseScore('sutom', 'SUTOM du jour, trop dur')).toBeUndefined()
    expect(parseScore('cemantix', 'cemantix, pas trouvé')).toBeUndefined()
    expect(parseScore('connections', 'Connections, pas de grille')).toBeUndefined()
    expect(parseScore('globle', 'Globle 4 essais')).toBeUndefined()
  })
})
