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
  /** Más estrellas conseguidas en cada nivel. Falta en los superados antes de que hubiera estrellas. */
  stars: Record<number, number>
  autoMark: boolean
  /** Partidas a medias, por nivel. */
  resumes: Record<number, Resume>
}

export const EMPTY_PROGRESS: Progress = { completed: 0, best: {}, stars: {}, autoMark: false, resumes: {} }

function record<T>(value: unknown): Record<number, T> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<number, T>) : {}
}

export function parseProgress(raw: string | null): Progress {
  try {
    if (!raw) return { ...EMPTY_PROGRESS }
    const data = JSON.parse(raw) as Partial<Progress> & { resume?: Resume | null }
    // Hasta la v1.1 solo se guardaba una partida a medias, en `resume`
    const old = data.resume ? { [data.resume.level]: data.resume } : {}
    return {
      completed: Number.isInteger(data.completed) ? data.completed! : 0,
      best: record<number>(data.best),
      stars: record<number>(data.stars),
      autoMark: !!data.autoMark,
      resumes: { ...old, ...record<Resume>(data.resumes) },
    }
  } catch {
    return { ...EMPTY_PROGRESS }
  }
}

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(KEY))
  } catch {
    return { ...EMPTY_PROGRESS }
  }
}

export function withoutResume(p: Progress, level: number): Progress {
  if (!p.resumes[level]) return p
  const resumes = { ...p.resumes }
  delete resumes[level]
  return { ...p, resumes }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // sin espacio o sin permiso: el juego sigue, solo no se guarda
  }
}
