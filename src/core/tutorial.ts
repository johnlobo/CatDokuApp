/**
 * El tutorial: una lección por cada regla de los gatos. En cada una hay un gato
 * puesto; el jugador rompe la regla para ver qué pasa, el juego tacha lo que
 * esa regla descarta y el jugador pone después un gato que sí vale.
 */
import { CAT, X, type Mark } from './types'

export const N = 5

// prettier-ignore
export const GRID = [
  0, 0, 0, 1, 1,
  2, 0, 1, 1, 1,
  2, 2, 3, 3, 1,
  2, 3, 3, 4, 4,
  2, 3, 4, 4, 4,
]

const row = (i: number) => Math.floor(i / N)
const col = (i: number) => i % N
const sameColor = (a: number, b: number) => GRID[a] === GRID[b]
const sameRow = (a: number, b: number) => row(a) === row(b)
const sameColumn = (a: number, b: number) => col(a) === col(b)
const touching = (a: number, b: number) => Math.abs(row(a) - row(b)) <= 1 && Math.abs(col(a) - col(b)) <= 1

interface Attempt {
  breaks: (cat: number, cell: number) => boolean
  /** Lo que se pide antes de tocar. */
  ask: string
  /** Lo que se explica con los dos gatos a la vista. */
  why: string
}

export interface Lesson {
  rule: string
  cat: number
  attempts: Attempt[]
  /** Lo que se dice con las casillas ya tachadas, al pedir el gato bueno. */
  place: string
  done: string
}

export const LESSONS: Lesson[] = [
  {
    rule: 'Un gato por color',
    cat: 13,
    attempts: [
      {
        breaks: sameColor,
        ask: 'Este color ya tiene su gato. Prueba a poner otro en el mismo color.',
        why: '¡No caben! En cada color vive un solo gato.',
      },
    ],
    place: 'El resto de su color queda tachado. Pon un gato en una casilla iluminada, de otro color.',
    done: '¡Eso es! Cada gato, en su color.',
  },
  {
    rule: 'Un gato por fila y columna',
    cat: 8,
    attempts: [
      {
        breaks: sameRow,
        ask: 'Ahora las líneas. Prueba a poner otro gato en la misma fila.',
        why: '¡No puede ser! En cada fila hay un solo gato.',
      },
      {
        breaks: sameColumn,
        ask: 'La fila queda tachada. Prueba ahora en la misma columna.',
        why: '¡Tampoco! En cada columna hay un solo gato.',
      },
    ],
    place: 'Fila y columna, tachadas. Pon un gato en una casilla iluminada.',
    done: '¡Muy bien! No comparten ni fila ni columna.',
  },
  {
    rule: 'Dos gatos nunca se tocan',
    cat: 12,
    attempts: [
      {
        breaks: touching,
        ask: 'A los gatos les gusta tener su espacio. Prueba a poner otro justo al lado, o en diagonal.',
        why: '¡Demasiado cerca! Los gatos no pueden tocarse, ni siquiera en diagonal.',
      },
    ],
    place: 'Todas las casillas de alrededor quedan tachadas. Pon un gato en una iluminada.',
    done: '¡Perfecto! Ya conoces las tres reglas.',
  },
]

export interface TutorialState {
  lesson: number
  /** Pruebas de la lección que ya se han hecho. */
  tried: number
  /** El gato mal puesto que se está explicando, y la prueba que lo explica. */
  clash: { cell: number; attempt: number } | null
  /** El gato bien puesto: la lección ha terminado. */
  placed: number | null
}

export const startLesson = (lesson: number): TutorialState => ({ lesson, tried: 0, clash: null, placed: null })

const cells = GRID.map((_, i) => i)

/** Casillas que descarta una prueba de la lección. */
function broken(lesson: Lesson, attempt: number): number[] {
  return cells.filter((i) => i !== lesson.cat && lesson.attempts[attempt].breaks(lesson.cat, i))
}

/** Casillas donde un segundo gato cumple las tres reglas, no solo la de la lección. */
function allowed({ cat }: Lesson): number[] {
  return cells.filter((i) => ![sameColor, sameRow, sameColumn, touching].some((breaks) => breaks(cat, i)))
}

/** Las casillas iluminadas: las que hay que tocar ahora. */
export function lit(s: TutorialState): number[] {
  if (s.clash || s.placed !== null) return []
  const lesson = LESSONS[s.lesson]
  if (s.tried === lesson.attempts.length) return allowed(lesson)
  const done = crossed(s)
  return broken(lesson, s.tried).filter((i) => !done.has(i))
}

function crossed(s: TutorialState): Set<number> {
  const lesson = LESSONS[s.lesson]
  return new Set(lesson.attempts.slice(0, s.tried).flatMap((_, k) => broken(lesson, k)))
}

export function marksOf(s: TutorialState): Mark[] {
  const x = crossed(s)
  const cats = [LESSONS[s.lesson].cat, s.clash?.cell, s.placed]
  return cells.map((i) => (cats.includes(i) ? CAT : x.has(i) ? X : 0))
}

/** Tocar una casilla. Las tachadas también responden: vuelven a explicar por qué no. */
export function tap(s: TutorialState, cell: number): TutorialState {
  if (s.clash || s.placed !== null) return s
  const lesson = LESSONS[s.lesson]
  if (lit(s).includes(cell)) {
    return s.tried === lesson.attempts.length ? { ...s, placed: cell } : { ...s, clash: { cell, attempt: s.tried } }
  }
  if (!crossed(s).has(cell)) return s
  const attempt = lesson.attempts.findIndex((_, k) => broken(lesson, k).includes(cell))
  return { ...s, clash: { cell, attempt } }
}

/** Quita el gato mal puesto; si era la prueba que tocaba, tacha lo que descarta. */
export function understood(s: TutorialState): TutorialState {
  if (!s.clash) return s
  return { ...s, clash: null, tried: Math.max(s.tried, s.clash.attempt + 1) }
}

export function textOf(s: TutorialState): string {
  const lesson = LESSONS[s.lesson]
  if (s.clash) return lesson.attempts[s.clash.attempt].why
  if (s.placed !== null) return lesson.done
  return lesson.attempts[s.tried]?.ask ?? lesson.place
}
