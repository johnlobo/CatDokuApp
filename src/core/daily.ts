/**
 * Reto diario: un tablero por día, el mismo para todos, según la fecha local.
 * Los días se numeran desde 1 (el día `start` de daily.json).
 */
import type { Level } from './types'

export interface DailyPack {
  version: number
  /** Fecha del reto n.º 1, AAAA-MM-DD (un lunes). */
  start: string
  /** [n, regiones por filas (un dígito por casilla), fila del gato de cada columna]. */
  boards: [number, string, string][]
}

export interface DailyResult {
  time: number
  stars: number
  hints: number
  /** Partidas que hicieron falta ese día, contando la ganada. */
  tries: number
}

export type DailyResults = Record<number, DailyResult>

const DAY_MS = 86_400_000

/** Número de reto de una fecha. Cuenta días de calendario: el cambio de hora no influye. */
export function dayNumber(start: string, date: Date): number {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((today - Date.parse(start)) / DAY_MS) + 1
}

/** El tablero de un día. Al acabarse la lista vuelve a empezar. */
export function dailyLevel(pack: DailyPack, day: number): Level {
  const count = pack.boards.length
  const [n, regions, solution] = pack.boards[(((day - 1) % count) + count) % count]
  return {
    level: day,
    n,
    regions: Array.from({ length: n }, (_, r) => Array.from(regions.slice(r * n, (r + 1) * n), Number)),
    solution: Array.from(solution, (r, c) => [Number(r), c]),
  }
}

/** Días seguidos superados. La racha sigue viva mientras no acabe el día de hoy. */
export function streak(results: DailyResults, today: number): number {
  let day = results[today] ? today : today - 1
  let count = 0
  while (results[day]) {
    count++
    day--
  }
  return count
}

export function bestStreak(results: DailyResults): number {
  let best = 0
  for (const key of Object.keys(results)) {
    const day = Number(key)
    if (!results[day + 1]) best = Math.max(best, streak(results, day))
  }
  return best
}

export function dayLabel(start: string, day: number): string {
  const date = new Date(Date.parse(start) + (day - 1) * DAY_MS)
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** Milisegundos hasta el próximo reto: la medianoche local. */
export function untilNext(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()
}

/** El texto para compartir. No da pistas sobre el tablero. */
export function shareText(o: {
  day: number
  date: string
  n: number
  result: DailyResult
  streak: number
  url: string
}): string {
  const { time, stars, hints, tries } = o.result
  const clock = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`
  const help = hints === 0 ? 'sin pistas' : hints === 1 ? '1 pista' : `${hints} pistas`
  return [
    `🐱 CatDoku diario n.º ${o.day} · ${o.date}`,
    `${'⭐'.repeat(stars)} ${clock} · ${o.n}×${o.n} · ${help}${tries > 1 ? ` · intento ${tries}` : ''}`,
    ...(o.streak > 1 ? [`🔥 Racha: ${o.streak} días`] : []),
    o.url,
  ].join('\n')
}
