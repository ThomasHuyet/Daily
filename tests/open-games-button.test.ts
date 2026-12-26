import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Game } from '../src/games/catalog'
import { OpenGamesButton } from '../src/home/OpenGamesButton'

// Jeux fictifs.
const game = (id: string): Game => ({ id, name: `Jeu ${id}`, url: `https://exemple.test/${id}`, kind: '' })

describe('bouton « Ouvrir les jeux »', () => {
  // Bug du 26/12/2026 : quand le navigateur ou une extension refuse toute ouverture par script,
  // le bouton n'ouvrait rien. Un vrai lien s'ouvre toujours.
  it('est un vrai lien vers le premier jeu restant', () => {
    const html = renderToStaticMarkup(createElement(OpenGamesButton, { remaining: [game('b'), game('c')], total: 3, onOpened: () => {} }))
    expect(html).toMatch(/^<a href="https:\/\/exemple\.test\/b" target="_blank" rel="noopener noreferrer"/)
    expect(html).toContain('Ouvrir les 2 jeux restants')
  })
})
