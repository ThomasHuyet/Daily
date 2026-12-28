import { Readable } from 'node:stream'
import { gzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { feedResponseSchema } from '../src/news/headline'

// Faux annuaire : chaque nom de site mène à l'adresse choisie par le test.
const addresses = vi.hoisted(() => ({ list: [] as { address: string; family: number }[] }))
vi.mock('node:dns', () => ({
  lookup: (_host: string, _options: unknown, done: (e: Error | null, a: unknown) => void) => done(null, addresses.list),
}))

const { isPublicAddress, publicLookup, publicUrl, readPublic } = await import('../src/news/public-fetch')
const { rateLimiter } = await import('../src/news/rate-limit')
const { describeFeed } = await import('../src/news/parse')

const page = (body: string | Buffer, headers: Record<string, string> = {}, status = 200) => async () => ({ status, headers, body: Readable.from([Buffer.from(body)]) })
const reason = (promise: Promise<unknown>) => promise.then(() => 'lu', (e: { reason?: string }) => e.reason)

const RSS = `<?xml version="1.0"?><rss><channel><title>Média fictif</title><language>fr</language>
  <item><title>Titre fictif</title><link>https://media.example/1</link><description>Intro.</description><pubDate>Thu, 17 Dec 2026 08:30:00 GMT</pubDate></item></channel></rss>`

describe('adresses acceptées', () => {
  it.each(['https://media.example/rss', 'https://www.media.example/spip.php?page=backend'])('accepte %s', (url) => {
    expect(publicUrl(url).href).toBe(url)
  })

  it.each([
    'http://media.example/rss',
    'file:///etc/passwd',
    'https://media.example:8443/rss',
    'https://moi:secret@media.example/rss',
    'https://127.0.0.1/rss',
    'https://2130706433/rss',
    'https://0x7f.1/rss',
    'https://[::1]/rss',
    'https://localhost/rss',
    'https://localhost./rss',
    'pas une adresse',
  ])('refuse %s', (url) => {
    expect(() => publicUrl(url)).toThrow('adresse')
  })

  it.each(['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.20.0.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1'])(
    'juge %s non publique',
    (ip) => expect(isPublicAddress(ip)).toBe(false),
  )

  it.each(['93.184.215.14', '172.32.0.1', '2606:4700::1111', '2a00:1450:4007::1'])('juge %s publique', (ip) => expect(isPublicAddress(ip)).toBe(true))
})

describe('site qui désigne une machine privée', () => {
  it('refuse dès qu’une seule des adresses est privée', () => {
    addresses.list = [{ address: '93.184.215.14', family: 4 }, { address: '10.0.0.1', family: 4 }]
    const done = vi.fn()
    publicLookup('piege.example', { all: true }, done)
    expect(done.mock.calls[0]?.[0]).toMatchObject({ reason: 'adresse' })
  })

  it('arrête la vraie connexion pour cette raison, pas à cause d’une panne', async () => {
    addresses.list = [{ address: '127.0.0.1', family: 4 }]
    expect(await reason(readPublic('https://piege.example/rss'))).toBe('adresse')
  })
})

describe('lecture', () => {
  it('suit une redirection vers un site public', async () => {
    const seen: string[] = []
    const transport = async (url: URL) => {
      seen.push(url.href)
      return seen.length === 1 ? page('', { location: '/flux.xml' }, 301)() : page(RSS)()
    }
    expect(await readPublic('https://media.example/rss', transport)).toBe(RSS)
    expect(seen).toEqual(['https://media.example/rss', 'https://media.example/flux.xml'])
  })

  it.each(['http://media.example/', 'https://127.0.0.1/', 'https://169.254.169.254/latest'])('refuse une redirection vers %s', async (location) => {
    const transport = vi.fn(page('', { location }, 302))
    expect(await reason(readPublic('https://media.example/rss', transport))).toBe('adresse')
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('s’arrête après trois redirections', async () => {
    const transport = vi.fn(page('', { location: '/encore' }, 302))
    expect(await reason(readPublic('https://media.example/rss', transport))).toBe('introuvable')
    expect(transport).toHaveBeenCalledTimes(4)
  })

  it('refuse un fichier trop lourd, même caché dans un petit fichier compressé', async () => {
    const heavy = Buffer.alloc(3_000_001, 'a')
    expect(await reason(readPublic('https://media.example/rss', page(heavy)))).toBe('trop-lourd')
    const packed = gzipSync(heavy)
    expect(packed.length).toBeLessThan(10_000)
    expect(await reason(readPublic('https://media.example/rss', page(packed, { 'content-encoding': 'gzip' })))).toBe('trop-lourd')
  })

  it('lit un flux compressé, et un flux qui n’est pas en UTF-8', async () => {
    expect(await readPublic('https://media.example/rss', page(gzipSync(RSS), { 'content-encoding': 'gzip' }))).toBe(RSS)
    const latin = Buffer.from('<?xml version="1.0" encoding="ISO-8859-1"?><rss>été</rss>', 'latin1')
    expect(await readPublic('https://media.example/rss', page(latin))).toContain('été')
  })

  it('distingue un site qui refuse d’une page absente ou d’une coupure', async () => {
    expect(await reason(readPublic('https://media.example/rss', page('', {}, 403)))).toBe('refus')
    expect(await reason(readPublic('https://media.example/rss', page('', {}, 404)))).toBe('introuvable')
    expect(await reason(readPublic('https://media.example/rss', () => Promise.reject(new Error('coupure'))))).toBe('introuvable')
  })
})

describe('reconnaître un flux', () => {
  it('lit le nom et la langue', () => {
    expect(describeFeed(RSS)).toEqual({ name: 'Média fictif', lang: 'fr' })
    expect(describeFeed('<feed xml:lang="en-GB"><title>Fictional</title></feed>')).toEqual({ name: 'Fictional', lang: 'en' })
  })

  it('refuse une page web, un texte quelconque et un flux piégé', () => {
    expect(describeFeed('<!doctype html><html><head><title>Accueil</title></head><body></body></html>')).toBeUndefined()
    expect(describeFeed('bonjour')).toBeUndefined()
    expect(describeFeed(`<!DOCTYPE rss [<!ENTITY a "aaaa">]>${RSS}`)).toBeUndefined()
  })
})

describe('limite d’appels', () => {
  it('compte par visiteur, puis repart après la fenêtre', () => {
    const allowed = rateLimiter(2, 1_000)
    expect([allowed('a', 0), allowed('a', 1), allowed('a', 2), allowed('b', 2)]).toEqual([true, true, false, true])
    expect(allowed('a', 1_001)).toBe(true)
  })
})

describe('fonction serveur des flux ajoutés', () => {
  const read = vi.fn<(url: string) => Promise<string>>()
  beforeEach(() => vi.stubEnv('CODE_INVITATION', 'code-fictif'))
  afterEach(() => {
    read.mockReset()
    vi.unstubAllEnvs()
  })

  async function call(body: unknown, headers: Record<string, string> = {}) {
    vi.resetModules()
    vi.doMock('../src/news/public-fetch', async (original) => ({ ...(await original<object>()), readPublic: read }))
    const { POST } = await import('../api/flux')
    const send = () => POST(new Request('https://daily.example/api/flux', { method: 'POST', body: JSON.stringify({ code: 'code-fictif', ...(body as object) }), headers }))
    return { response: await send(), send }
  }

  it('renvoie le nom du flux et ses articles, sans mise en cache', async () => {
    read.mockResolvedValue(RSS)
    const { response } = await call({ url: ' https://media.example/rss ' })
    const body = feedResponseSchema.parse(await response.json())
    expect(read).toHaveBeenCalledWith('https://media.example/rss')
    expect(body.name).toBe('Média fictif')
    expect(body.headlines).toMatchObject([{ title: 'Titre fictif', source: 'Média fictif', link: 'https://media.example/1' }])
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it('coupe une introduction trop longue', async () => {
    read.mockResolvedValue(RSS.replace('Intro.', 'mot '.repeat(300)))
    const { response } = await call({ url: 'https://media.example/rss' })
    const { headlines } = feedResponseSchema.parse(await response.json())
    expect(headlines[0]?.summary).toMatch(/^mot .*mot…$/)
    expect(headlines[0]?.summary.length).toBeLessThanOrEqual(200)
  })

  it('ne laisse rien ressortir d’une page qui n’est pas un flux', async () => {
    read.mockResolvedValue('<html><body>contenu privé</body></html>')
    const { response } = await call({ url: 'https://media.example/' })
    expect([response.status, await response.json()]).toEqual([422, { error: 'page' }])
  })

  it('refuse une demande venue d’un autre site, ou sans adresse', async () => {
    expect((await call({ url: 'https://media.example/rss' }, { 'sec-fetch-site': 'cross-site' })).response.status).toBe(400)
    expect((await call({})).response.status).toBe(400)
    expect(read).not.toHaveBeenCalled()
  })

  it('refuse sans le bon code, et ne lit rien', async () => {
    const { response } = await call({ url: 'https://media.example/rss', code: 'autre' })
    expect([response.status, await response.json()]).toEqual([403, { error: 'code' }])
    expect(read).not.toHaveBeenCalled()
  })

  it.each([undefined, '', '  '])('reste fermée si les réglages n’ont pas de code (%j)', async (value) => {
    vi.stubEnv('CODE_INVITATION', value)
    expect((await call({ url: 'https://media.example/rss', code: value ?? '' })).response.status).toBe(403)
  })

  it('arrête quelqu’un qui essaie de deviner le code', async () => {
    const { send } = await call({ url: 'https://media.example/rss', code: 'autre' })
    for (let i = 0; i < 9; i++) expect((await send()).status).toBe(403)
    expect((await send()).status).toBe(429)
  })

  it('bloque un visiteur après 60 lectures', async () => {
    read.mockResolvedValue(RSS)
    const { send } = await call({ url: 'https://media.example/rss' }, { 'x-real-ip': '198.51.100.7' })
    for (let i = 0; i < 59; i++) await send()
    const response = await send()
    expect([response.status, await response.json()]).toEqual([429, { error: 'trop-d-appels' }])
  })
})
