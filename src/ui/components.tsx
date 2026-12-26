import type { ReactNode } from 'react'

/** Couleurs de carte (voir src/index.css). Sans couleur, la carte est blanche, ou vert foncé en thème sombre. */
export type Tone = 'yellow' | 'sky' | 'pink' | 'lilac' | 'orange' | 'lime' | 'white' | 'forest' | 'ink'
export const TONES: Record<Tone, string> = {
  yellow: 'tone-yellow',
  sky: 'tone-sky',
  pink: 'tone-pink',
  lilac: 'tone-lilac',
  orange: 'tone-orange',
  lime: 'tone-lime',
  white: 'tone-white',
  forest: 'tone-forest',
  ink: 'tone-ink',
}

/** Carte de base ; `done` l'affiche en retrait (un jeu déjà fait, par exemple). */
export function Card({ children, className = '', done = false, tone }: { children: ReactNode; className?: string; done?: boolean; tone?: Tone }) {
  return <div className={`rounded-3xl ${tone ? TONES[tone] : ''} ${done ? 'bg-surface-2' : 'bg-surface'} ${className || 'p-5'}`}>{children}</div>
}

/** Titre de page, avec une action à droite (ex. « Modifier » sur la page Jeux). */
export function PageTitle({ children, subtitle, action }: { children: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {subtitle && <p className="mb-1 font-medium text-muted first-letter:uppercase">{subtitle}</p>}
        <h1 className="text-4xl leading-none font-extrabold tracking-tight">{children}</h1>
      </div>
      {action}
    </header>
  )
}

/** Classes partagées : bouton plein (action principale), bouton discret, lien, champ. */
export const ui = {
  primary:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-semibold text-on-accent hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-fg focus-visible:outline-none disabled:opacity-50',
  secondary:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-surface-2 px-4 font-semibold text-fg hover:bg-line focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
  /** Bouton discret posé sur le fond de la page, hors d'une carte. */
  onPage:
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-surface px-4 font-semibold text-fg hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
  link: 'text-sm font-medium text-accent-ink hover:underline disabled:text-muted disabled:no-underline',
  input:
    'w-full rounded-2xl border border-line bg-surface px-3 py-2.5 text-sm text-fg placeholder:text-muted focus:border-accent focus:outline-none',
}

const MARK_TONES: readonly Tone[] = ['yellow', 'sky', 'pink', 'lilac', 'orange']

/** Pastille d'un jeu : sa première lettre, dans une couleur propre à Daily (jamais celle du jeu officiel). */
export function GameMark({ name, index }: { name: string; index: number }) {
  const tone = MARK_TONES[index % MARK_TONES.length] ?? 'yellow'
  return (
    <span
      aria-hidden="true"
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-lg font-extrabold ${TONES[tone]}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}

type IconName = 'today' | 'me' | 'games' | 'news' | 'gear' | 'flame' | 'check' | 'arrow' | 'edit' | 'up' | 'down' | 'close' | 'star' | 'refresh' | 'plus' | 'send' | 'back' | 'flip' | 'drag' | 'dislike'

const PATHS: Record<IconName, ReactNode> = {
  // Un paquet de cartes : la page Aujourd'hui.
  today: (
    <>
      <rect x="4" y="3" width="12" height="16" rx="3" />
      <path d="M19 7v11a3 3 0 0 1-3 3H9" />
    </>
  ),
  me: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
    </>
  ),
  games: (
    <>
      <rect x="3" y="7" width="18" height="11" rx="4" />
      <path d="M8 11v3M6.5 12.5h3M15 12h.01M17 14h.01" />
    </>
  ),
  news: (
    <>
      <path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2" />
      <path d="M8 9h5M8 13h5" />
    </>
  ),
  // Curseurs de réglage (une roue dentée simplifiée ressemblait trop à un soleil, pris pour le thème).
  gear: <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" />,
  flame: <path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z" />,
  check: <path d="M5 12l5 5 9-10" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  star: <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z" />,
  refresh: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  send: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4z" />,
  back: <path d="M15 5l-7 7 7 7" />,
  flip: <path d="M4 9h13a4 4 0 0 1 0 8h-5M8 5L4 9l4 4" />,
  drag: <path d="M5 9h14M5 15h14" />,
  dislike: <path d="M17 3v11M7 14H4.8A1.8 1.8 0 0 1 3 12l1.2-7A2.4 2.4 0 0 1 6.6 3H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3l-4 7a2.5 2.5 0 0 1-2.5-2.5V14z" />,
  plus: <path d="M12 5v14M5 12h14" />,
}

export function Icon({ name, size = 20, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}

/** Série d'un jeu ou globale : une flamme et un nombre de jours. */
export function Streak({ days, label }: { days: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold text-accent-ink" aria-label={`${label} : ${days} jour${days > 1 ? 's' : ''}`} title={label}>
      <Icon name="flame" size={16} />
      {days}
    </span>
  )
}
