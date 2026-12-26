/**
 * Lecture, par notre serveur, d'une adresse choisie par un utilisateur.
 *
 * Un serveur qui lit des adresses libres peut être détourné, par exemple pour atteindre des
 * machines privées. On n'accepte donc que le https vers des sites publics. Le contrôle se fait
 * au moment de la connexion, sur l'adresse réellement jointe : un nom de site qui désigne une
 * machine privée est refusé, y compris après une redirection.
 */
import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { request } from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import type { Readable } from 'node:stream'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'

export type ReadFailure = 'adresse' | 'introuvable' | 'refus' | 'trop-lourd' | 'page'

/** Échec dont l'app sait expliquer la raison à l'utilisateur. */
export class ReadError extends Error {
  readonly reason: ReadFailure
  constructor(reason: ReadFailure) {
    super(reason)
    this.reason = reason
  }
}

const TIMEOUT_MS = 6_000
const MAX_BYTES = 3_000_000
const MAX_REDIRECTS = 3

/** Plages IPv4 qui ne mènent pas à un site public (registre IANA des adresses à usage spécial). */
const PRIVATE_V4 = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  PRIVATE_V4.addSubnet(net, prefix, 'ipv4')

/** En IPv6, seule la plage 2000::/3 est publique ; on en retire les tunnels et les plages réservées. */
const GLOBAL_V6 = new BlockList()
GLOBAL_V6.addSubnet('2000::', 3, 'ipv6')
const RESERVED_V6 = new BlockList()
for (const [net, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const)
  RESERVED_V6.addSubnet(net, prefix, 'ipv6')

export function isPublicAddress(ip: string): boolean {
  if (isIP(ip) === 4) return !PRIVATE_V4.check(ip, 'ipv4')
  if (isIP(ip) === 6) return GLOBAL_V6.check(ip, 'ipv6') && !RESERVED_V6.check(ip, 'ipv6')
  return false
}

/** Adresse acceptable : https, port habituel, un nom de site (pas une adresse IP), sans identifiant. */
export function publicUrl(value: string, base?: URL): URL {
  if (value.length > 2_000 || !URL.canParse(value, base)) throw new ReadError('adresse')
  const url = new URL(value, base)
  const host = url.hostname
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') throw new ReadError('adresse')
  if (host.startsWith('[') || isIP(host) !== 0 || !host.includes('.') || host.endsWith('.')) throw new ReadError('adresse')
  return url
}

/** Cherche l'adresse IP du site et refuse la connexion si l'une d'elles n'est pas publique. */
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    const first = addresses?.[0]
    if (error || !first) return callback(error ?? new ReadError('introuvable'), '', 0)
    if (!addresses.every((a) => isPublicAddress(a.address))) return callback(new ReadError('adresse'), '', 0)
    if (options.all) callback(null, addresses)
    else callback(null, first.address, first.family)
  })
}

export interface RawResponse {
  status: number
  headers: Record<string, string | string[] | undefined>
  body: Readable
}
export type Transport = (url: URL, signal: AbortSignal) => Promise<RawResponse>

const overHttps: Transport = (url, signal) =>
  new Promise((resolve, reject) => {
    request(
      url,
      {
        signal,
        lookup: publicLookup,
        // Une connexion neuve à chaque fois : aucune connexion déjà ouverte n'échappe au contrôle de l'adresse.
        agent: false,
        headers: {
          'User-Agent': 'Daily RSS reader',
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
          'Accept-Encoding': 'gzip, deflate, br',
        },
      },
      (response) => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: response }),
    )
      .on('error', reject)
      .end()
  })

const header = (headers: RawResponse['headers'], name: string) => String(headers[name] ?? '')

/** Lit le corps en s'arrêtant dès la limite, comptée après décompression : un petit fichier peut en cacher un énorme. */
async function readBody({ headers, body }: RawResponse): Promise<Buffer> {
  const decoder = { gzip: createGunzip, deflate: createInflate, br: createBrotliDecompress }[header(headers, 'content-encoding')]
  const stream = decoder ? body.pipe(decoder()) : body
  // « pipe » ne transmet pas les erreurs : une coupure doit arrêter la lecture.
  if (stream !== body) body.on('error', (error) => stream.destroy(error))
  const chunks: Buffer[] = []
  let size = 0
  try {
    for await (const chunk of stream) {
      size += (chunk as Buffer).length
      if (size > MAX_BYTES) throw new ReadError('trop-lourd')
      chunks.push(chunk as Buffer)
    }
  } finally {
    body.destroy()
  }
  return Buffer.concat(chunks)
}

/** Texte dans l'encodage annoncé par le site ou par le fichier (certains flux ne sont pas en UTF-8). */
function decode(bytes: Buffer, contentType: string): string {
  const label = /charset="?([\w-]+)/i.exec(contentType)?.[1] ?? /^[^>]*encoding=["']([\w-]+)/i.exec(bytes.subarray(0, 200).toString('latin1'))?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(label).decode(bytes)
  } catch {
    return new TextDecoder().decode(bytes)
  }
}

/** Texte lu à cette adresse, redirections suivies et contrôlées une par une. */
export async function readPublic(address: string, transport: Transport = overHttps): Promise<string> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = publicUrl(address)
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await transport(url, signal)
      const location = header(response.headers, 'location')
      if ([301, 302, 303, 307, 308].includes(response.status) && location) {
        response.body.destroy()
        url = publicUrl(location, url)
        continue
      }
      if (response.status !== 200) {
        response.body.destroy()
        throw new ReadError(response.status === 404 || response.status === 410 ? 'introuvable' : 'refus')
      }
      return decode(await readBody(response), header(response.headers, 'content-type'))
    }
  } catch (error) {
    // Site absent, coupure ou délai dépassé : même réponse, sans détail technique.
    throw error instanceof ReadError ? error : new ReadError('introuvable')
  }
  throw new ReadError('introuvable')
}
