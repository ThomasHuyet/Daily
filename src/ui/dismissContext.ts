import { createContext, use } from 'react'
import type { Subject } from '../news/subjects'

/** Écarte la carte d'un sujet ; le panneau « Carte écartée » demande ensuite pourquoi. */
export const DismissContext = createContext<(subject: Subject) => void>(() => undefined)
export const useDismiss = () => use(DismissContext)
