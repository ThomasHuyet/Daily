import { Link } from 'react-router'
import { PageTitle } from '../ui/components'

export function NotFoundPage() {
  return (
    <>
      <PageTitle subtitle="Cette page n’existe pas.">Introuvable</PageTitle>
      <Link to="/" className="text-accent-ink hover:underline">
        Retour à Aujourd’hui
      </Link>
    </>
  )
}
