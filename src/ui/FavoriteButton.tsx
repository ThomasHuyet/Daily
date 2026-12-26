import { db } from '../games/db'
import type { Headline } from '../news/headline'
import { toggleFavorite, useFavorites } from '../settings/settings'
import { Icon } from './components'

/** Étoile de favori d'un article. */
export function FavoriteButton({ headline }: { headline: Headline & { topic?: string } }) {
  const favorite = useFavorites()?.some((f) => f.link === headline.link) ?? false
  const label = favorite ? 'Retirer des favoris' : 'Garder en favori'
  return (
    <button type="button" onClick={() => void toggleFavorite(db, headline)} aria-pressed={favorite} aria-label={label} title={label} className="flex size-11 items-center justify-center rounded-xl">
      <Icon name="star" size={24} filled={favorite} />
    </button>
  )
}
