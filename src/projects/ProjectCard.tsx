import { cardBox, cardTitle, toneOf, wholeCard } from '../subjects/SubjectCards'
import type { Project } from './project'

/** Carte « Projet GitHub de la semaine », dans la rangée Tech. */
export function ProjectCard({ project, index }: { project: Project; index: number }) {
  const [author, name] = project.name.split('/')
  return (
    <article className={`${toneOf(index)} ${cardBox}`}>
      <span className="text-[15px] font-medium">Projet GitHub de la semaine</span>
      <h3 className={cardTitle}>
        <a href={project.link} target="_blank" rel="noopener noreferrer" className={wholeCard}>
          {name}
        </a>
      </h3>
      <p lang="en" className="line-clamp-5 text-[17px] leading-[1.35] [overflow-wrap:anywhere]">
        {project.description}
      </p>
      <div className="mt-auto pt-1 text-sm">
        <p className="font-semibold">
          {project.stars.toLocaleString('fr-FR')} étoiles, par {author}
        </p>
        <p>Licence {project.licence}, description de l’auteur</p>
        <p className="mt-1 font-semibold">Projet non vérifié par Picore</p>
      </div>
    </article>
  )
}
