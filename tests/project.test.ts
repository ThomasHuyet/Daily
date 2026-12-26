import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../api/projet'
import { openDb } from '../src/games/db'
import { mondayOf } from '../src/lib/days'
import { parseProjects, searchUrl, type Project } from '../src/projects/project'
import { loadProject, prepareProject } from '../src/projects/store'

// Projets fictifs.
const repository = (extra: object = {}) => ({
  full_name: 'exemple/boussole',
  description: 'A tiny map viewer',
  html_url: 'https://github.com/exemple/boussole',
  stargazers_count: 1200,
  fork: false,
  topics: ['maps'],
  license: { spdx_id: 'MIT' },
  ...extra,
})
const parse = (...items: unknown[]) => parseProjects({ items })
const project = (name: string): Project => ({ name: `exemple/${name}`, description: 'Fictif', link: `https://github.com/exemple/${name}`, stars: 1000, licence: 'MIT' })

afterEach(() => vi.unstubAllGlobals())

describe('filtre des projets GitHub', () => {
  it('garde un projet décrit et sous licence libre', () => {
    expect(parse(repository())).toEqual([{ name: 'exemple/boussole', description: 'A tiny map viewer', link: 'https://github.com/exemple/boussole', stars: 1200, licence: 'MIT' }])
  })

  it('écarte sans licence reconnue, sans description, copie, ou lien hors de GitHub', () => {
    expect(
      parse(repository({ license: null }), repository({ license: { spdx_id: 'NOASSERTION' } }), repository({ description: ' ' }), repository({ fork: true }), repository({ html_url: 'https://exemple.test/x' }), { bizarre: true }),
    ).toEqual([])
  })

  it('écarte piratage, contournement, contenus sans filtre et promesses de gains, où que soit le mot', () => {
    for (const extra of [{ description: 'Your uncensored AI' }, { full_name: 'exemple/ios-jailbreak' }, { topics: ['pentesting'] }, { description: 'No-filter chat' }, { description: 'Trading bot' }]) expect(parse(repository(extra))).toEqual([])
    // Un mot anodin qui contient les mêmes lettres reste permis.
    expect(parse(repository({ description: 'Generate a Rust configuration' }))).toHaveLength(1)
  })

  it('cherche les projets créés depuis un mois', () => {
    expect(new URL(searchUrl(new Date('2026-12-26T12:00:00Z'))).searchParams.get('q')).toContain('created:>=2026-11-26')
  })
})

describe('fonction serveur', () => {
  it('renvoie les projets, et une erreur sans cache si GitHub refuse', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ items: [repository()] })))
    expect((await (await GET()).json()).projects).toHaveLength(1)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 403 })))
    const refused = await GET()
    expect(refused.status).toBe(502)
    expect(refused.headers.get('cache-control')).toBe('no-store')
  })
})

describe('projet de la semaine', () => {
  const name = `test-${Math.random()}`
  afterEach(() => Dexie.delete(name))

  it('commence le lundi', () => {
    expect(['2026-12-21', '2026-12-26', '2026-12-27', '2026-12-28'].map(mondayOf)).toEqual(['2026-12-21', '2026-12-21', '2026-12-21', '2026-12-28'])
  })

  it('ne change pas pendant la semaine, puis en montre un autre', async () => {
    const db = openDb(name)
    const fetcher = vi.fn(async () => [project('un'), project('deux')])
    await prepareProject(db, '2026-12-26', fetcher)
    await prepareProject(db, '2026-12-27', fetcher)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect((await loadProject(db, '2026-12-27'))?.name).toBe('exemple/un')
    expect(await loadProject(db, '2026-12-28')).toBeNull()
    await prepareProject(db, '2026-12-28', fetcher)
    expect((await loadProject(db, '2026-12-28'))?.name).toBe('exemple/deux')
    db.close()
  })
})
