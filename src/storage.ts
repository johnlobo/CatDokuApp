/** Progreso guardado en el navegador (localStorage). */
import type { Mark } from './core/types'

const KEY = 'catdoku.v1'

export interface Resume {
  level: number
  marks: Mark[]
  elapsed: number
  lives: number
  hintsUsed: number
}

export interface Progress {
  /** Niveles superados: el siguiente que se juega es completed + 1. */
  completed: number
  /** Mejor tiempo de cada nivel superado, en segundos. */
  best: Record<number, number>
  autoMark: boolean
  /** La partida a medias, si la hay. */
  resume: Resume | null
}

export const EMPTY_PROGRESS: Progress = { completed: 0, best: {}, autoMark: false, resume: null }

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...EMPTY_PROGRESS }
    const data = JSON.parse(raw) as Partial<Progress>
    return {
      completed: Number.isInteger(data.completed) ? data.completed! : 0,
      best: data.best && typeof data.best === 'object' ? data.best : {},
      autoMark: !!data.autoMark,
      resume: data.resume ?? null,
    }
  } catch {
    return { ...EMPTY_PROGRESS }
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // sin espacio o sin permiso: el juego sigue, solo no se guarda
  }
}
