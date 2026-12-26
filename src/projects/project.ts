import { z } from 'zod'

/** Un projet open source récent, tel que la fonction serveur le renvoie à l'app. */
export const projectSchema = z.object({
  /** « auteur/projet » */
  name: z.string().regex(/^[\w.-]+\/[\w.-]+$/).max(140),
  /** Description écrite par l'auteur du projet, presque toujours en anglais : affichée telle quelle. */
  description: z.string().min(1).max(300),
  link: z.url({ protocol: /^https$/, hostname: /^github\.com$/ }),
  stars: z.number().int().nonnegative(),
  licence: z.string().min(1).max(40),
})
export type Project = z.infer<typeof projectSchema>

export const projectsResponseSchema = z.object({ projects: z.array(projectSchema).max(50) })

const DAY_MS = 86_400_000
/** Un projet est « nouveau » pendant un mois. */
const MAX_AGE_DAYS = 30

/** Recherche officielle de GitHub : projets créés depuis un mois, les plus aimés d'abord. */
export function searchUrl(now = new Date()): string {
  const since = new Date(now.getTime() - MAX_AGE_DAYS * DAY_MS).toISOString().slice(0, 10)
  return `https://api.github.com/search/repositories?${new URLSearchParams({ q: `created:>=${since} stars:>500 archived:false`, sort: 'stars', order: 'desc', per_page: '50' })}`
}

/**
 * Projets écartés : contournement de protections, piratage, contenus sans filtre, outils d'attaque,
 * paris et promesses de gains. Le filtre lit les mots du projet, il ne contrôle pas son code.
 */
const UNWANTED =
  /uncensor|abliterat|jailbreak|no-?filter|unfiltered|nsfw|porn|nude|undress|deepfake|face-?swap|crack(ed|er|ing)?\b|pirat|torrent|keygen|warez|bypass|unlock(er|ed)?\b|spoof|cheat|aimbot|hack|pentest|exploit|malware|ransomware|phishing|stealer|keylog|\brat\b|botnet|ddos|\bosint\b|reverse[ -]engineer|decompil|leaked|trading|airdrop|memecoin|casino|gambling|betting/i

const repositorySchema = z.object({
  full_name: z.string(),
  description: z.string().nullable(),
  html_url: z.string(),
  stargazers_count: z.number(),
  fork: z.boolean().optional(),
  topics: z.array(z.string()).optional(),
  license: z.object({ spdx_id: z.string().nullable() }).nullable(),
})

const short = (text: string) => (text.length > 300 ? `${text.slice(0, 299).trimEnd()}…` : text)

/** Garde les projets décrits, sous une licence libre reconnue par GitHub, et sans mot indésirable. */
export function parseProjects(json: unknown): Project[] {
  const items = z.object({ items: z.array(z.unknown()) }).parse(json).items
  return items.flatMap((item) => {
    const repository = repositorySchema.safeParse(item)
    if (!repository.success) return []
    const { full_name: name, description, html_url: link, stargazers_count: stars, fork, topics = [], license } = repository.data
    const licence = license?.spdx_id
    if (fork || !licence || licence === 'NOASSERTION' || !description?.trim()) return []
    if (UNWANTED.test([name, description, ...topics].join(' '))) return []
    const project = projectSchema.safeParse({ name, description: short(description.trim().replace(/\s+/g, ' ')), link, stars, licence })
    return project.success ? [project.data] : []
  })
}
