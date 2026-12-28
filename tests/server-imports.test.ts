import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Sur Vercel, la fonction serveur tourne en Node sans bundler : un import relatif
// sans extension « .js » fait planter la fonction (erreur 500 à chaque appel).
const SERVER_FILES = ['api/news.ts', 'api/ephemeride.ts', 'src/events/event.ts', 'api/repere.ts', 'src/news/reference.ts', 'src/news/parse.ts', 'src/news/headline.ts', 'src/news/sources.ts', 'api/projet.ts', 'src/projects/project.ts', 'api/flux.ts', 'src/news/public-fetch.ts', 'src/news/rate-limit.ts', 'src/news/invite.ts', 'src/news/points.ts']

describe('imports de la fonction serveur', () => {
  it.each(SERVER_FILES)('%s : imports relatifs en .js', (file) => {
    const source = readFileSync(file, 'utf8')
    const relative = [...source.matchAll(/from '(\.[^']*)'/g)].map((m) => m[1])
    for (const path of relative) expect(path).toMatch(/\.js$/)
  })
})
