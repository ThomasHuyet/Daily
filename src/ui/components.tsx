import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-slate-800 p-4 ${className}`}>{children}</div>
}

export function PageTitle({ children, subtitle }: { children: ReactNode; subtitle?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{children}</h1>
      {subtitle && <p className="mt-1 text-slate-400">{subtitle}</p>}
    </header>
  )
}

/** Bloc provisoire : ce qui arrivera sur la page avec la prochaine PR. */
export function Upcoming({ children }: { children: ReactNode }) {
  return <Card className="border border-dashed border-slate-600 bg-transparent text-slate-400">{children}</Card>
}
