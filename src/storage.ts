/** Progreso guardado en el navegador (localStorage). */
import type { DailyResult, DailyResults } from './core/daily'
import type { Mark } from './core/types'

const KEY = 'catdoku.v1'

export interface Resume {
  level: number
  marks: Mark[]
  elapsed: number
  lives: number
  hintsUsed: number
}

export interface DailyProgress {
  /** Retos superados, por número de día. */
  results: DailyResults
  /** Partidas perdidas del último día en que se perdió alguna. */
  failed: { day: number; count: number } | null
  /** El reto a medias; su `level` es el número de día. */
  resume: Resume | null
}

export interface Progress {
  /** Hasta la v1.11 los niveles iban seguidos: están superados del 1 a este. Ya no cambia. */
  completed: number
  /** El último nivel al que se ha jugado. */
  last: number | null
  /** Mejor tiempo de cada nivel superado, en segundos. */
  best: Record<number, number>
  /** Más estrellas conseguidas en cada nivel. Falta en los superados antes de que hubiera estrellas. */
  stars: Record<number, number>
  autoMark: boolean
  music: boolean
  sound: boolean
  /** Ya ha visto (o saltado) el tutorial. */
  tutorial: boolean
  /** Partidas a medias, por nivel. */
  resumes: Record<number, Resume>
  daily: DailyProgress
}

export const EMPTY_PROGRESS: Progress = {
  completed: 0,
  last: null,
  best: {},
  stars: {},
  autoMark: false,
  music: true,
  sound: true,
  tutorial: false,
  resumes: {},
  daily: { results: {}, failed: null, resume: null },
}

function record<T>(value: unknown): Record<number, T> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<number, T>) : {}
}

export function parseProgress(raw: string | null): Progress {
  try {
    if (!raw) return { ...EMPTY_PROGRESS }
    const data = JSON.parse(raw) as Partial<Progress> & { resume?: Resume | null }
    // Hasta la v1.1 solo se guardaba una partida a medias, en `resume`
    const old = data.resume ? { [data.resume.level]: data.resume } : {}
    const resumes = { ...old, ...record<Resume>(data.resumes) }
    const results = record<DailyResult>(data.daily?.results)
    // Quien ya jugaba antes de que hubiera tutorial no lo necesita
    const played = !!data.completed || Object.keys(record(data.best)).length > 0 || Object.keys(resumes).length > 0 || Object.keys(results).length > 0 || !!data.daily?.resume
    return {
      completed: Number.isInteger(data.completed) ? data.completed! : 0,
      last: Number.isInteger(data.last) ? data.last! : null,
      best: record<number>(data.best),
      stars: record<number>(data.stars),
      autoMark: !!data.autoMark,
      music: data.music !== false,
      sound: data.sound !== false,
      tutorial: data.tutorial === true || played,
      resumes,
      daily: {
        results,
        failed: data.daily?.failed ?? null,
        resume: data.daily?.resume ?? null,
      },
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

function sameResume(a: Resume | null | undefined, b: Resume): boolean {
  return (
    !!a &&
    a.level === b.level &&
    a.elapsed === b.elapsed &&
    a.lives === b.lives &&
    a.hintsUsed === b.hintsUsed &&
    a.marks.length === b.marks.length &&
    a.marks.every((m, i) => m === b.marks[i])
  )
}

// Los cambios de progreso devuelven el mismo objeto si no hay nada que guardar

export function saveResume(p: Progress, resume: Resume): Progress {
  if (p.last === resume.level && sameResume(p.resumes[resume.level], resume)) return p
  return { ...p, last: resume.level, resumes: { ...p.resumes, [resume.level]: resume } }
}

/** Nivel superado: se guarda lo mejor de cada cosa y se borra su partida a medias. */
export function finishLevel(p: Progress, level: number, { time, stars }: { time: number; stars: number }): Progress {
  return {
    ...withoutResume(p, level),
    last: level,
    best: { ...p.best, [level]: Math.min(time, p.best[level] ?? Infinity) },
    stars: { ...p.stars, [level]: Math.max(stars, p.stars[level] ?? 0) },
  }
}

export function saveDailyResume(p: Progress, resume: Resume): Progress {
  return sameResume(p.daily.resume, resume) ? p : { ...p, daily: { ...p.daily, resume } }
}

function failures(p: Progress, day: number): number {
  return p.daily.failed?.day === day ? p.daily.failed.count : 0
}

export function failDaily(p: Progress, day: number): Progress {
  return { ...p, daily: { ...p.daily, failed: { day, count: failures(p, day) + 1 }, resume: null } }
}

/** Reto superado. Si ese día ya se había perdido alguna partida, vale una estrella. */
export function finishDaily(
  p: Progress,
  day: number,
  r: { time: number; stars: number; hintsUsed: number },
): Progress {
  if (p.daily.results[day]) return p
  const failed = failures(p, day)
  const result = { time: r.time, stars: failed ? 1 : r.stars, hints: r.hintsUsed, tries: failed + 1 }
  return { ...p, daily: { results: { ...p.daily.results, [day]: result }, failed: null, resume: null } }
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
