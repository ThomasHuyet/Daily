import { useSyncExternalStore } from 'react'

/**
 * Thème de l'app : clair, sombre, ou celui du système (par défaut).
 * Rangé dans le localStorage : c'est un réglage de l'appareil, lu avant
 * le premier affichage pour éviter un flash de la mauvaise couleur.
 */
export type ThemeChoice = 'system' | 'light' | 'dark'
export const THEME_CHOICES: readonly { id: ThemeChoice; label: string }[] = [
  { id: 'system', label: 'Système' },
  { id: 'light', label: 'Clair' },
  { id: 'dark', label: 'Sombre' },
]

const KEY = 'daily-theme'
const listeners = new Set<() => void>()

export function readTheme(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): ThemeChoice {
  const value = storage?.getItem(KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

/** Thème réellement affiché, une fois « système » résolu. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): 'light' | 'dark' {
  return choice === 'system' ? (prefersDark ? 'dark' : 'light') : choice
}

const darkQuery = () => globalThis.matchMedia?.('(prefers-color-scheme: dark)')

export function applyTheme(choice: ThemeChoice = readTheme()): void {
  const theme = resolveTheme(choice, darkQuery()?.matches ?? true)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0d211a' : '#d7e5dc')
}

export function setTheme(choice: ThemeChoice): void {
  if (choice === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, choice)
  applyTheme(choice)
  listeners.forEach((l) => l())
}

/** Suit le thème du système quand le choix est « Système ». */
export function watchSystemTheme(): void {
  darkQuery()?.addEventListener('change', () => applyTheme())
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => readTheme(),
  )
}
