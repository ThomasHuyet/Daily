import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../api/repere'
import { openDb, type StoredHeadline } from '../src/games/db'
import { parseFeed } from '../src/news/parse'
import { isName, parseReference } from '../src/news/reference'
import { DEFAULT_SOURCES } from '../src/news/sources'
import { groupSubjects, isAbout, isOneSided, nameToExplain, otherView, pickCards, subjectOf } from '../src/news/subjects'
import { loadInterestSubjects, loadSubjects } from '../src/news/useSubjects'
import { markRead, topicsReadOn } from '../src/news/store'
import { exportBackup, importBackup } from '../src/settings/backup'
import { loadSources, saveInterests, saveSources, saveTopicSettings } from '../src/settings/settings'
import { articlesTitle, countAndDates, countAndMedias, coverage, presentation } from '../src/subjects/text'

// Titres et noms fictifs.
const news = (title: string, day = '20', extra: Partial<StoredHeadline> = {}): StoredHeadline => {
  const link = `https://exemple.test/${encodeURIComponent(title)}`
  return { id: `france:${link}`, topic: 'france', title, link, summary: '', publishedAt: `2026-12-${day}T10:00:00.000Z`, source: 'Basta!', lang: 'fr', day: `2026-12-${day}`, read: false, ...extra }
}
const groups = (list: StoredHeadline[]) => groupSubjects(list).map((s) => s.articles.length)

describe('regroupement par sujet', () => {
  it('réunit les articles qui citent le même nom peu courant', () => {
    expect(groups([news('Le programme d’Armelle Kervadec'), news('Écologie : que veut Kervadec ?', '21')])).toEqual([2])
  })

  it('réunit deux titres qui partagent deux mots marquants, même au pluriel', () => {
    expect(groups([news('Le site des amendes piraté'), news('Amende : le fichier piraté contient des adresses', '21')])).toEqual([2])
  })

  it('ne rapproche pas sur un pays, un dirigeant, une marque ou un siècle', () => {
    expect(groups([news('Une grève en France'), news('Un musée ouvre en France')])).toEqual([1, 1])
    expect(groups([news('Budget : Emmanuel Macron tranche'), news('Le chien d’Emmanuel Macron')])).toEqual([1, 1])
    expect(groups([news('Une série de Netflix sur la mer'), news('Le prix de Netflix augmente')])).toEqual([1, 1])
    expect(groups([news('Une enquête au XIXᵉ siècle'), news('Des ouvriers au XIXᵉ siècle')])).toEqual([1, 1])
  })

  it('ne rapproche pas deux faits divers du même département, sauf s’ils ont autre chose en commun', () => {
    expect(groups([news('Une battue en Meurthe-et-Moselle'), news('Un braquage en Meurthe-et-Moselle')])).toEqual([1, 1])
    expect(groups([news('Marées : deux noyés dans le Morbihan'), news('Dans le Morbihan, le spectacle des marées')])).toEqual([2])
  })

  it('n’enchaîne pas : A lié à B et B lié à C ne mettent pas A avec C', () => {
    const list = [news('Tempête sur Plouvran', '20'), news('Plouvran et Kerbel réunis', '21'), news('Le port de Kerbel', '22')]
    expect(groups(list)).toEqual([3])
    expect(groups([...list, news('Kerbel fête son phare', '19')]).reduce((a, b) => a + b)).toBe(4)
    const [first] = groupSubjects(list)
    expect(first?.lead.title).toBe('Plouvran et Kerbel réunis')
  })

  it('sépare deux articles trop éloignés dans le temps', () => {
    expect(groups([news('Tempête sur Plouvran', '01'), news('Le marché de Plouvran', '20')])).toEqual([1, 1])
  })

  it('compte une fois un article paru dans deux thèmes ou avec un suffixe de suivi, et garde ses thèmes', () => {
    const link = 'https://exemple.test/a'
    const [s, ...others] = groupSubjects([news('Un vote', '20', { link: `${link}#x` }), news('Un vote', '20', { link: `${link}#y`, topic: 'politique-france' })])
    expect(others).toEqual([])
    expect(s?.topics.sort()).toEqual(['france', 'politique-france'])
  })

  it('met les sujets vus par plusieurs médias en tête, puis alterne les médias', () => {
    const list = [news('Un', '22'), news('Deux', '21'), news('Trois', '20', { source: 'Global Voices' }), news('Port de Kerbel', '11'), news('Kerbel et Kerbel', '10', { source: 'The Conversation' })]
    expect(groupSubjects(list).map((s) => s.lead.source)).toEqual(['Basta!', 'Basta!', 'Global Voices', 'Basta!'])
  })

  it('écarte les directs', () => {
    expect(groupSubjects([news('DIRECT. Un match fictif')])).toEqual([])
  })
})

describe('fiche d’un sujet', () => {
  const a = news('Le programme d’Armelle Kervadec', '15', { topic: 'politique-france' })
  const b = news('Kervadec et la mer', '23', { source: 'The Conversation' })
  const [both] = groupSubjects([a, b])

  it('signale un sujet politique raconté par un seul média', () => {
    expect(isOneSided(both!)).toBe(false)
    expect(isOneSided(groupSubjects([a])[0]!)).toBe(true)
    expect(isOneSided(groupSubjects([news('Une recette')])[0]!)).toBe(false)
  })

  it('part de l’article de la carte, et marche même s’il n’est plus dans la semaine', () => {
    expect(subjectOf([both!], a).articles.map((h) => h.title)).toEqual([a.title, b.title])
    expect(subjectOf([], a).articles).toEqual([a])
  })

  it('écrit les nombres, les médias et les dates en français', () => {
    expect(countAndMedias(both!)).toBe('2 articles, The Conversation et Basta!')
    expect(countAndDates(both!)).toBe('2 articles de 2 médias, du 15 au 23 décembre')
    expect(countAndDates(subjectOf([], a))).toBe('1 article de Basta!, le 15 décembre')
    expect(articlesTitle(3)).toBe('Trois articles pour comprendre')
  })
})

describe('repère Wikipédia', () => {
  const page = (extract: string, extra = {}) => ({ type: 'standard', title: 'Armelle Kervadec', extract, content_urls: { desktop: { page: 'https://fr.wikipedia.org/wiki/Armelle_Kervadec' } }, ...extra })

  it('choisit le nom complet le plus cité, sans le mot qui ouvre la phrase', () => {
    expect(nameToExplain([news('De Nil Farou à Armelle Kervadec', '20'), news('Le plan d’Armelle Kervadec', '20')])).toBe('Armelle Kervadec')
    expect(nameToExplain([news('Pourquoi Kerbel gagne')])).toBeNull()
    expect(nameToExplain([news('Au Sénégal, un procès')])).toBeNull()
    expect(nameToExplain([news('Emmanuel Macron voyage')])).toBeNull()
  })

  it('refuse un homonyme qui n’a rien à voir avec le sujet', () => {
    const [s] = groupSubjects([news('Le moteur solaire d’Armelle Kervadec', '20')])
    expect(isAbout(s!, 'Armelle Kervadec', 'Armelle Kervadec est une ingénieure, pionnière du moteur solaire.')).toBe(true)
    expect(isAbout(s!, 'Armelle Kervadec', 'Armelle Kervadec est une navigatrice bretonne.')).toBe(false)
  })

  it('lit une page, sans couper sur « J. », et refuse homonymies et autres pages', () => {
    expect(parseReference(page('Armelle J. Kervadec est maire. Elle est née à Brest.'), 'Armelle Kervadec')?.text).toBe('Armelle J. Kervadec est maire. Elle est née à Brest.')
    expect(parseReference(page('x', { type: 'disambiguation' }), 'Armelle Kervadec')).toBeNull()
    expect(parseReference(page('x', { title: 'Brest' }), 'Armelle Kervadec')).toBeNull()
    expect(parseReference(page('x', { content_urls: { desktop: { page: 'https://evil.example/' } } }), 'Armelle Kervadec')).toBeNull()
  })

  it('fonction serveur : nom contrôlé, absence gardée en cache, erreur jamais', async () => {
    expect(isName('Armelle Kervadec')).toBe(true)
    const get = (nom: string) => GET(new Request(`https://daily.example/api/repere?nom=${encodeURIComponent(nom)}`))
    expect((await get('../../feed')).status).toBe(400)
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('', { status: 429 }))
    vi.stubGlobal('fetch', fetchMock)
    const none = await get('Armelle Kervadec')
    expect(await none.json()).toEqual({ reference: null })
    expect(none.headers.get('Cache-Control')).toContain('s-maxage')
    const ko = await get('Armelle Kervadec')
    expect([ko.status, ko.headers.get('Cache-Control')]).toEqual([502, 'no-store'])
    vi.unstubAllGlobals()
  })
})

describe('choix des sources', () => {
  const names: string[] = []
  const open = () => {
    const name = `test-${Math.random()}`
    names.push(name)
    return openDb(name)
  }
  afterEach(async () => {
    for (const name of names.splice(0)) await Dexie.delete(name)
  })

  it('ne montre que les médias choisis, et relit les flux après un changement', async () => {
    const db = open()
    const now = new Date('2026-12-22T12:00:00Z')
    await db.headlines.bulkPut([news('Un'), news('Deux', '20', { source: 'Global Voices' })])
    await db.editions.put({ topic: 'france', day: '2026-12-22', fetchedAt: '', failed: [] })
    await saveSources(db, ['Basta!'])
    expect((await loadSubjects(db, 7, now)).map((s) => s.lead.title)).toEqual(['Un'])
    await saveSources(db, ['Global Voices'])
    expect((await loadSubjects(db, 7, now)).map((s) => s.lead.title)).toEqual(['Deux'])
    expect(await db.editions.count()).toBe(0)
  })

  it('nouvel appareil : médias ouverts seulement', async () => {
    expect(await loadSources(open())).toEqual(DEFAULT_SOURCES)
  })

  it('appareil déjà utilisé : reçoit les médias par défaut, garde son historique et ses réglages', async () => {
    const name = `test-${Math.random()}`
    names.push(name)
    const old = new Dexie(name)
    old.version(4).stores({ plays: 'id, day, gameId', headlines: 'id, topic, publishedAt', editions: 'topic', settings: 'key', days: 'day' })
    await old.table('editions').put({ topic: 'france', day: '2026-12-25', fetchedAt: '', failed: [] })
    await old.table('plays').put({ id: '2026-12-25:wordle', gameId: 'wordle', day: '2026-12-25', openedAt: '' })
    await old.table('settings').put({ key: 'interests', value: ['Mars'] })
    old.close()
    const db = openDb(name)
    expect(await loadSources(db)).toEqual(DEFAULT_SOURCES)
    expect([await db.plays.count(), await db.editions.count()]).toEqual([1, 0])
    expect((await db.settings.get('interests'))?.value).toEqual(['Mars'])
    db.close()
  })

  it('range dans le thème IA les articles de tous les thèmes, ou les laisse à leur place s’il n’est pas suivi', async () => {
    const name = `test-${Math.random()}`
    names.push(name)
    const db = openDb(name)
    const now = new Date('2026-12-21T12:00:00Z')
    const school = news('L’IA à l’école', '20')
    await db.headlines.bulkPut([school, { ...school, id: `culture:${school.link}`, topic: 'culture' }, news('Un vote', '20')])
    expect((await loadSubjects(db, 7, now)).map((s) => [s.lead.title, ...s.topics]).sort()).toEqual([['L’IA à l’école', 'ia'], ['Un vote', 'france']])
    await markRead(db, school.link, 'ia', '2026-12-21')
    expect(await topicsReadOn(db, '2026-12-21')).toBe(1)
    await saveTopicSettings(db, [{ id: 'ia', followed: false, keywords: [] }])
    expect((await loadSubjects(db, 7, now)).find((s) => s.lead.title === 'L’IA à l’école')?.topics.sort()).toEqual(['culture', 'france'])
    db.close()
  })

  it('ajoute les médias ouverts récents au choix déjà fait, sans remettre ceux qui ont été retirés', async () => {
    const name = `test-${Math.random()}`
    names.push(name)
    const old = new Dexie(name)
    old.version(5).stores({ plays: 'id, day, gameId', headlines: 'id, topic, publishedAt', editions: 'topic', settings: 'key', days: 'day' })
    await old.table('settings').put({ key: 'sources', value: ['The Conversation'] })
    old.close()
    const db = openDb(name)
    expect((await loadSources(db)).sort()).toEqual(['JusticeInfo', 'La Quadrature du Net', 'Le Taurillon', 'SciDev.Net', 'Service Public', 'The Conversation', 'Vie publique'])
    db.close()
  })

  it('suit la sauvegarde ; une ancienne sauvegarde active les médias par défaut', async () => {
    const db = open()
    await saveSources(db, ['Basta!'])
    const backup = await exportBackup(db)
    const other = open()
    await importBackup(other, backup)
    expect(await loadSources(other)).toEqual(['Basta!'])
    await importBackup(other, { ...backup, sources: undefined })
    expect(await loadSources(other)).toEqual(DEFAULT_SOURCES)
  })

  it('oublie les médias retirés de Daily, avec leurs titres déjà enregistrés', async () => {
    const db = open()
    const now = new Date('2026-12-22T12:00:00Z')
    await db.headlines.bulkPut([news('Un', '20', { source: 'Basta!' }), news('Deux', '20', { source: 'franceinfo' })])
    await saveSources(db, ['franceinfo', 'Basta!'])
    expect(await loadSources(db)).toEqual(['Basta!'])
    expect((await loadSubjects(db, 7, now)).map((s) => s.lead.title)).toEqual(['Un'])
  })

  it('remet les médias par défaut si tous les médias choisis ont été retirés, mais respecte un choix vide', async () => {
    const db = open()
    await saveSources(db, ['Le Monde'])
    expect(await loadSources(db)).toEqual(DEFAULT_SOURCES)
    await saveSources(db, [])
    expect(await loadSources(db)).toEqual([])
  })
})

it('ne garde que l’introduction quand le flux ajoute des liens derrière', () => {
  const xml = '<rss><channel><item><title>T</title><link>https://exemple.test/a</link><pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>L’introduction.</p> - <a href="x">Rubrique</a> / Mot-clé]]></description></item></channel></rss>'
  expect(parseFeed(xml, { source: 'Basta!', topic: 'france', lang: 'fr', url: '' })[0]?.summary).toBe('L’introduction.')
})

describe('cartes par thème', () => {
  const now = new Date('2026-12-26T12:00:00Z')
  const on = (date: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({ lead: news(`Sujet ${date} ${i}`), articles: [news(`Sujet ${date} ${i}`, '20', { publishedAt: `${date}T10:00:00.000Z` })], topics: ['france'] }))

  it('garde la semaine seule quand elle suffit, avec dix cartes au plus', () => {
    expect(pickCards([...on('2026-12-24', 5), ...on('2026-12-15', 4)], now)).toHaveLength(5)
    expect(pickCards(on('2026-12-24', 14), now)).toHaveLength(10)
  })

  it('remonte à 14 puis 31 jours s’il manque des cartes, la semaine en premier', () => {
    const cards = pickCards([...on('2026-12-01', 3), ...on('2026-12-15', 1), ...on('2026-12-24', 2)], now)
    expect(cards.map((c) => c.articles[0]?.publishedAt.slice(8, 10))).toEqual(['24', '24', '15', '01', '01', '01'])
    expect(pickCards(on('2026-11-01', 3), now)).toEqual([])
  })

  it('met les cartes déjà vues après les nouvelles, y compris celles qui dépassaient la dixième place', () => {
    const list = on('2026-12-24', 12)
    const seen = new Set(list.slice(0, 4).map((s) => s.lead.link))
    const cards = pickCards(list, now, seen)
    expect(cards.map((c) => list.indexOf(c))).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 0, 1])
  })
})

describe('qui parle', () => {
  it('trouve l’article d’un autre média, jamais du même', () => {
    const lead = news('Le programme de Kervadec')
    const other = news('Kervadec en campagne', '21', { source: 'The Conversation' })
    expect(otherView({ lead, articles: [lead, news('Kervadec, suite'), other], topics: [] })).toBe(other)
    expect(otherView({ lead, articles: [lead, news('Kervadec, suite')], topics: [] })).toBeNull()
  })

  it('présente chaque média en une ligne', () => {
    expect(presentation('The Conversation', false)).toBe('Des chercheurs expliquent l’actualité')
    expect(presentation('The Conversation', true)).toBe('The Conversation : des chercheurs expliquent l’actualité')
    expect(presentation('Média inconnu', true)).toBeNull()
    const lead = news('Un sujet seul')
    expect(coverage({ lead, articles: [lead], topics: [] })).toBe('Basta!, 20 décembre')
  })
})

describe('mes intérêts', () => {
  it('cherche dans tous les thèmes du mois, même non suivis', async () => {
    const db = openDb(`interets-${Math.random()}`)
    await saveSources(db, ['Basta!'])
    await db.headlines.bulkAdd([news('Une sonde vers Mars', '05', { topic: 'sciences' }), news('Un autre sujet')])
    expect(await loadInterestSubjects(db, new Date('2026-12-26T12:00:00Z'))).toEqual([])
    await saveInterests(db, ['Mars'])
    expect((await loadInterestSubjects(db, new Date('2026-12-26T12:00:00Z'))).map((s) => s.lead.title)).toEqual(['Une sonde vers Mars'])
    await db.delete()
  })
})
