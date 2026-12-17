import { PageTitle, Upcoming } from '../ui/components'

export function NewsPage() {
  return (
    <>
      <PageTitle subtitle="Les titres du jour, par sujet.">News</PageTitle>
      <Upcoming>La newsletter du jour (titres des flux RSS, par sujet) arrive avec une prochaine PR.</Upcoming>
    </>
  )
}
