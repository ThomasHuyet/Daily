import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../api/ephemeride'
import { isMonthDay, parseEvents, pickEvents } from '../src/events/event'
import { openDb, type DailyDB, type StoredHeadline } from '../src/games/db'
import { buildCards, shareOf } from '../src/packet/cards'
import { APP_URL, messageOf } from '../src/packet/share'
import { selectNews } from '../src/packet/select'
import { addEvents, loadPacket, preparePacket } from '../src/packet/store'

const now = new Date('2026-12-26T12:00:00Z')
const today = '2026-12-26'
// Titres fictifs.
const news = (topic: string, title: string, hoursAgo = 3, extra: Partial<StoredHeadline> = {}): StoredHeadline => {
  const link = `https://exemple.test/${encodeURIComponent(title)}`
  return { id: `${topic}:${link}`, topic, title, link, summary: 'Intro', publishedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(), source: 'Basta!', lang: 'fr', day: today, read: false, ...extra }
}
const topics = ['france', 'monde', 'tech', 'sciences', 'sport']
const titles = (list: StoredHeadline[]) => list.map((h) => h.title)

describe('choix des news du paquet', () => {
  it('met en tête le sujet dont le plus d’articles parlent, puis un article par thème', () => {
    const list = [
      news('france', 'Une tempête fictive traverse la Bretagne', 5),
      news('france', 'Bretagne : la tempête faiblit', 30),
      news('monde', 'Accord fictif', 1),
      news('tech', 'Puce fictive', 90),
    ]
    expect(titles(selectNews(list, { now, topics }))).toEqual(['Une tempête fictive traverse la Bretagne', 'Accord fictif', 'Puce fictive'])
  })

  it('écarte les articles en anglais, les directs et les thèmes non suivis', () => {
    const list = [
      news('monde', 'English title', 1, { lang: 'en' }),
      news('sport', 'DIRECT. Match fictif', 1),
      news('cuisine', 'Pas suivi', 1),
      news('tech', 'Gardé', 1),
    ]
    expect(titles(selectNews(list, { now, topics }))).toEqual(['Gardé'])
  })

  it('reconnaît le même article dans deux flux malgré un suffixe de suivi différent', () => {
    const link = 'https://exemple.test/article'
    const list = [news('france', 'Bref', 1, { link: `${link}#flux-france` }), news('monde', 'Bref', 1, { link: `${link}#flux-monde` })]
    expect(selectNews(list, { now, topics })).toHaveLength(1)
  })

  it('ne rapproche pas deux articles sur un nom cité partout', () => {
    const list = [
      news('france', 'Emmanuel Macron visite un musée', 3),
      news('france', 'Emmanuel Macron parle du budget', 4),
      news('tech', 'Le site des amendes piraté', 9),
      news('tech', 'Amendes : ce que contient le fichier piraté', 40),
    ]
    expect(selectNews(list, { now, topics })[0]?.title).toBe('Le site des amendes piraté')
  })

  it('ne ressert ni les articles ni le sujet du jour de la veille', () => {
    const yesterday = news('france', 'Une tempête fictive traverse la Bretagne', 30)
    const list = [yesterday, news('france', 'La Bretagne après la tempête', 2), news('monde', 'Autre sujet', 4)]
    expect(selectNews(list, { now, topics, previous: [yesterday] })[0]?.title).toBe('Autre sujet')
  })
})

describe('paquet enregistré', () => {
  let db: DailyDB
  beforeEach(() => {
    db = openDb(`test-${Math.random()}`)
  })
  afterEach(async () => {
    await db.delete()
  })

  it('ne change pas les cartes déjà données, et complète un paquet trop court', async () => {
    await db.headlines.put(news('france', 'Première', 3))
    await preparePacket(db, today, now)
    await db.headlines.bulkPut([news('france', 'Plus récente', 1), ...['monde', 'tech', 'sciences', 'sport'].map((t) => news(t, `Titre ${t}`))])
    await preparePacket(db, today, now)
    expect(titles((await loadPacket(db))!.news)).toEqual(['Première', 'Titre monde', 'Titre tech', 'Titre sciences', 'Titre sport'])
  })

  it('ne ressert jamais un article, même deux jours plus tard', async () => {
    const day = (n: number) => new Date(now.getTime() + n * 86_400_000)
    await db.headlines.bulkPut(Array.from({ length: 12 }, (_, i) => news('france', `Mot${'abcdefghijkl'[i]}xyz`, i + 1)))
    const given: string[] = []
    for (const n of [0, 1, 2]) {
      await preparePacket(db, `2026-12-${26 + n}`, day(n))
      given.push(...titles((await loadPacket(db))!.news))
    }
    expect([given.length, new Set(given).size]).toEqual([12, 12])
    // Tout a été servi : le paquet du jour est vide plutôt que répété.
    await preparePacket(db, '2026-12-29', day(3))
    expect(await loadPacket(db)).toMatchObject({ day: '2026-12-29', news: [] })
  })

  it('relit un paquet enregistré avant cette règle, et n’en ressert pas les cartes', async () => {
    const [before, yesterday, fresh] = [news('france', 'Avant-hier', 50), news('france', 'Hier', 26), news('monde', 'Neuve', 2)]
    await db.headlines.bulkPut([before, yesterday, fresh])
    await db.settings.put({ key: 'packet', value: { day: '2026-12-25', news: [yesterday], events: [], previous: [before] } })
    await preparePacket(db, today, now)
    expect(titles((await loadPacket(db))!.news)).toEqual(['Neuve'])
  })

  it('garde le paquet précédent tant qu’aucune news n’est disponible', async () => {
    await db.headlines.put(news('france', 'Hier', 3))
    await preparePacket(db, today, now)
    await db.headlines.clear()
    await preparePacket(db, '2026-12-27', new Date('2026-12-27T12:00:00Z'))
    expect((await loadPacket(db))?.day).toBe(today)
  })

  it('n’appelle « Ce jour-là » qu’une fois par jour', async () => {
    await db.headlines.put(news('france', 'Une', 3))
    await preparePacket(db, today, now)
    const fetcher = vi.fn(async () => [{ year: 1898, text: 'Événement', url: 'https://fr.wikipedia.org/wiki/Test' }])
    await addEvents(db, today, fetcher)
    await addEvents(db, today, fetcher)
    expect(fetcher.mock.calls).toEqual([['12-26']])
    expect((await loadPacket(db))?.events).toHaveLength(1)
  })
})

describe('cartes', () => {
  it('saute ce qui manque et finit par l’invitation à jouer', () => {
    const cards = buildCards({ day: today, news: [news('france', 'Une')], events: [] })
    expect(cards.map((c) => c.kind)).toEqual(['news', 'end'])
    expect(shareOf(cards[0]!)).toEqual({ text: 'Une (Basta!)', url: 'https://exemple.test/Une' })
    expect(shareOf(cards[1]!)).toBeNull()
  })

  it('partage l’article d’abord, puis le lien de Daily', () => {
    expect(messageOf({ text: 'Une (Basta!)', url: 'https://exemple.test/Une' })).toBe(`Une (Basta!)\nhttps://exemple.test/Une\n\nTrouvé sur Daily : ${APP_URL}`)
    expect(messageOf({ text: '2 sur 3' })).toBe(`2 sur 3\n\nPour jouer : ${APP_URL}`)
  })
})

describe('Ce jour-là', () => {
  const raw = (year: number, text: string, page = 'https://fr.wikipedia.org/wiki/Test') => ({ year, text, pages: [{ content_urls: { desktop: { page } } }] })

  it('nettoie les textes et ignore les liens hors de Wikipédia', () => {
    const events = parseEvents({ events: [raw(1991, 'le pays (en orange) change de nom.'), raw(1992, 'Piégé', 'https://evil.example/'), { year: 1 }] })
    expect(events.map((e) => e.text)).toEqual(['Le pays change de nom.'])
    expect(parseEvents({ events: [raw(2009, 'La Slovaquie entre dans la zone euro ;'), raw(1991, 'Quais classés au patrimoine mondial,.')] }).map((e) => e.text)).toEqual(['La Slovaquie entre dans la zone euro.', 'Quais classés au patrimoine mondial.'])
    expect(parseEvents('<html>')).toEqual([])
  })

  it('évite les pages d’une année ou d’un jour', () => {
    const page = (name: string) => ({ content_urls: { desktop: { page: `https://fr.wikipedia.org/wiki/${name}` } } })
    const [event] = parseEvents({ events: [{ year: 2004, text: 'Vote.', pages: [page('1997'), page('21_novembre'), page('26_d%C3%A9cembre'), page('Ukraine')] }] })
    expect(event?.url).toBe('https://fr.wikipedia.org/wiki/Ukraine')
  })

  it('choisit trois époques différentes', () => {
    const events = parseEvents({ events: [887, 1418, 1898, 1945, 1990, 2017].map((y) => raw(y, `Année ${y}`)) })
    expect(pickEvents(events).map((e) => e.year)).toEqual([887, 1898, 1990])
  })

  it('reconnaît les jours qui existent', () => {
    expect(['02-29', '12-26'].every(isMonthDay)).toBe(true)
    expect(['02-30', '13-01', '1-1', '../x'].some(isMonthDay)).toBe(false)
  })

  it('fonction serveur : jour contrôlé, réponse en cache, erreur jamais en cache', async () => {
    expect((await GET(new Request('https://daily.example/api/ephemeride?jour=../../x'))).status).toBe(400)
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ events: [raw(1898, 'Test')] })).mockResolvedValueOnce(new Response('', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)
    const request = () => GET(new Request('https://daily.example/api/ephemeride?jour=12-26'))
    const ok = await request()
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://fr.wikipedia.org/api/rest_v1/feed/onthisday/events/12/26')
    expect(ok.headers.get('Cache-Control')).toContain('s-maxage=86400')
    const ko = await request()
    expect([ko.status, ko.headers.get('Cache-Control')]).toEqual([502, 'no-store'])
    vi.unstubAllGlobals()
  })
})
