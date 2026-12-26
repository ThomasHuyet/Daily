export interface Shared {
  text: string
  url?: string
}

/** Ouvre le partage du téléphone ; sans lui (la plupart des PC), copie le message. */
export async function share({ text, url }: Shared): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url })
      return 'shared'
    } catch (error) {
      // Partage refermé par l'utilisateur : ce n'est pas une erreur.
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
