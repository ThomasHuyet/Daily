/** Adresse publique de l'app. Écrite ici plutôt que lue dans la page : l'adresse d'un aperçu demande une connexion Vercel. */
export const APP_URL = 'https://daily-sepia-delta.vercel.app'

export interface Shared {
  text: string
  /** Page d'origine : article, événement ou source. Absente pour un score. */
  url?: string
  /** Mots avant le lien de Daily quand il n'y a pas de page d'origine. */
  invite?: string
}

/**
 * Message complet. Tout tient dans le texte, le lien de Daily en dernier : les messageries
 * montrent en général l'aperçu du premier lien, qui doit rester celui de l'article.
 */
export function messageOf({ text, url, invite = 'Pour jouer' }: Shared): string {
  return url ? `${text}\n${url}\n\nTrouvé sur Daily : ${APP_URL}` : `${text}\n\n${invite} : ${APP_URL}`
}

/** Ouvre le partage du téléphone ; sans lui (la plupart des PC), copie le message. */
export async function share(shared: Shared): Promise<'shared' | 'copied' | 'failed'> {
  const text = messageOf(shared)
  if (navigator.share) {
    try {
      await navigator.share({ text })
      return 'shared'
    } catch (error) {
      // Partage refermé par l'utilisateur : ce n'est pas une erreur.
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
