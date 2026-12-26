import { describe, expect, it } from 'vitest'
import { parseFeed } from '../src/news/parse'
import { AI_TOPIC, isAboutAi, DEFAULT_SOURCES, FEEDS, isCovered, MEDIAS, topicOfPublicNews, TOPICS, feedsOf } from '../src/news/sources'

// Seuls les médias dont les conditions ont été vérifiées (fiche Daily du vault).
const VERIFIED_HOSTS = ['theconversation.com', 'basta.media', 'fr.globalvoices.org', 'www.vie-publique.fr', 'www.taurillon.org', 'www.justiceinfo.net', 'www.laquadrature.net']

describe('sources des news', () => {
  it('ne lit que des flux https de médias vérifiés', () => {
    for (const feed of FEEDS) {
      const url = new URL(feed.url)
      expect(url.protocol).toBe('https:')
      expect(VERIFIED_HOSTS).toContain(url.hostname)
    }
  })

  it('donne au moins un flux à chaque sujet sauf Sport, sans source réutilisable à ce jour, et seulement à des sujets connus', () => {
    for (const topic of TOPICS.filter((t) => t.id !== AI_TOPIC && t.id !== 'sport')) expect(feedsOf(topic.id).length).toBeGreaterThan(0)
    const ids = TOPICS.map((t) => t.id)
    for (const feed of FEEDS) expect(ids).toContain(feed.topic)
  })

  it('décrit chaque média, et les active tous sur un nouvel appareil', () => {
    const names = MEDIAS.map((m) => m.name)
    for (const feed of FEEDS) expect(names).toContain(feed.source)
    for (const m of MEDIAS) expect(DEFAULT_SOURCES).toContain(m.name)
  })

  it('sait quels thèmes les sources choisies alimentent', () => {
    expect(isCovered('ecologie', DEFAULT_SOURCES)).toBe(true)
    expect(isCovered('politique-internationale', DEFAULT_SOURCES)).toBe(true)
    expect(isCovered('sport', DEFAULT_SOURCES)).toBe(false)
  })

  it("n'a pas de flux en double", () => {
    expect(new Set(FEEDS.map((f) => `${f.topic} ${f.url}`)).size).toBe(FEEDS.length)
  })
})

describe('Thème Intelligence artificielle', () => {
  it('reconnaît un titre qui parle d’IA, sans se tromper de mot', () => {
    for (const title of ['L’IA à l’école', 'Des IA génératives au travail', 'Un modèle de langage fictif', 'Intelligence artificielle : le point', 'How AI changes maps'])
      expect(isAboutAi(title)).toBe(true)
    for (const title of ['Un air de Libéria', 'J’ai lu : le bilan', 'MARIA et le MAIRE', 'Une AIDE pour tous']) expect(isAboutAi(title)).toBe(false)
  })
  it('a besoin d’au moins un média choisi', () => {
    expect(isCovered(AI_TOPIC, DEFAULT_SOURCES)).toBe(true)
    expect(isCovered(AI_TOPIC, [])).toBe(false)
  })
})

describe('La Quadrature du Net', () => {
  it('garde les articles, sans les appels aux dons, les lettres d’info ni les identifiants à la place des auteurs', () => {
    const item = (title: string) => `<item><title>${title}</title><link>https://exemple.test/${encodeURIComponent(title)}</link><pubDate>Wed, 23 Dec 2026 12:00:00 +0000</pubDate><description>Intro fictive.</description><dc:creator>afictive</dc:creator></item>`
    const xml = `<rss><channel>${item('Le chiffrement fictif')}${item('QSPTAG #1')}${item('Bilan fictif – Soutenez-nous !')}</channel></rss>`
    expect(FEEDS.filter((f) => f.source === 'La Quadrature du Net').flatMap((f) => parseFeed(xml, f).map((h) => [h.title, h.author]))).toEqual([['Le chiffrement fictif', undefined]])
  })
})

describe('Vie publique : un seul flux, rangé par thème', () => {
  it('range selon le titre et les mots-clés, « Actu France » à défaut', () => {
    expect(topicOfPublicNews('Les règles de parrainage des candidats, Élection présidentielle')).toBe('politique-france')
    expect(topicOfPublicNews('Un accord signé avec l’UE, Commerce international')).toBe('politique-internationale')
    expect(topicOfPublicNews('Des cultures plus sobres, Technique agricole, Eau')).toBe('ecologie')
    expect(topicOfPublicNews('Un avis sur les comptes, Dette publique')).toBe('economie')
    expect(topicOfPublicNews('Des lits rouverts, Hôpitaux')).toBe('sciences')
    expect(topicOfPublicNews('Les chiffres de la population, Démographie')).toBe('france')
    // Un mot-clé ne doit pas être reconnu au milieu d'un autre.
    expect(topicOfPublicNews('Un nouveau bateau rue du Port')).toBe('france')
  })

  it('met chaque article dans un seul thème, avec son introduction et son auteur', () => {
    const item = (title: string, subject: string, author: string) =>
      `<item><title>${title}</title><link>https://exemple.test/${title}</link><pubDate>Wed, 23 Dec 2026 00:00:00 +0100</pubDate><dc:subject>${subject}</dc:subject><dc:description>Intro fictive.</dc:description><dc:creator>${author}</dc:creator></item>`
    const xml = `<rss><channel>${item('Vote', 'Parlement', 'La Rédaction')}${item('Rivages', 'Climat', 'Ana Fictive')}</channel></rss>`
    const read = FEEDS.filter((f) => f.source === 'Vie publique').flatMap((f) => parseFeed(xml, f).map((h) => [f.topic, h.title, h.summary, h.author]))
    expect(read).toEqual([
      ['politique-france', 'Vote', 'Intro fictive.', undefined],
      ['ecologie', 'Rivages', 'Intro fictive.', 'Ana Fictive'],
    ])
  })
})
