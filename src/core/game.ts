/**
 * Una partida, con las reglas del juego de CPC:
 *
 * - Un gato solo se puede poner (no se quita) y solo se comprueba al ponerlo.
 *   El primer gato equivocado gasta la vida: la casilla recibe una X y el reloj
 *   se para hasta que el jugador lo ve (estado "mistake"). El segundo termina
 *   la partida ("lost").
 * - Las X son notas del jugador y nunca se comprueban; no se ponen sobre un gato.
 *   Deslizando el dedo se ponen (o se quitan) en todas las casillas que toca.
 * - La pista k de la partida suma k * 15 s al reloj. Pedir otra vez la misma
 *   pista no cuenta como otra: lleva a su casilla (ONE) o pone la X (TRIAL).
 * - Cada tramo tiene su límite de tiempo; al alcanzarlo, "timeup".
 * - AUTO MARK: al poner un gato correcto se marcan con X las casillas vacías de
 *   su fila, su columna, su región y sus 8 vecinas.
 * - Deshacer solo afecta a las X del jugador: un gato no se quita, y las X que
 *   pone el juego (gato equivocado, AUTO MARK, pista) tampoco se deshacen.
 * - Estrellas al ganar: 3 sin fallos ni pistas, 2 con pistas, 1 con un fallo.
 *
 * Las funciones no cambian el estado que reciben: devuelven uno nuevo.
 */
import { hint as computeHint, ONE, TRIAL, type Hint } from './hint'
import { CAT, EMPTY, X, type Level, type Mark } from './types'

export type Status = 'playing' | 'mistake' | 'won' | 'lost' | 'timeup'

/** Un cambio de X del jugador que se puede deshacer: [casilla, lo que había]. */
export interface Change {
  /** Arrastre al que pertenece, o null si fue un toque. */
  stroke: number | null
  cells: [number, Mark][]
}

export interface GameState {
  level: number
  n: number
  grid: number[]
  solution: [number, number][]
  marks: Mark[]
  lives: number
  hintsUsed: number
  /** Segundos de reloj, con lo que suman las pistas. */
  elapsed: number
  timeLimit: number
  status: Status
  /** La pista que se está mostrando, si la hay. */
  hint: Hint | null
  /** Casilla a resaltar tras pedir dos veces la misma pista ONE. */
  focus: number | null
  /** Última casilla con un gato equivocado. */
  wrong: number | null
  /** Cambios de X del jugador, del más antiguo al más reciente. */
  history: Change[]
}

export interface Rules {
  lives: number
  hintCostSeconds: number
}

export function newGame(level: Level, timeLimit: number, rules: Rules): GameState {
  const { n } = level
  return {
    level: level.level,
    n,
    grid: level.regions.flat(),
    solution: level.solution,
    marks: new Array<Mark>(n * n).fill(EMPTY),
    lives: rules.lives,
    hintsUsed: 0,
    elapsed: 0,
    timeLimit,
    status: 'playing',
    hint: null,
    focus: null,
    wrong: null,
    history: [],
  }
}

export function isSolution(s: GameState, i: number): boolean {
  return s.solution.some(([r, c]) => r * s.n + c === i)
}

/** Casillas que AUTO MARK tacha al poner un gato en i. */
export function autoMarkCells(n: number, grid: readonly number[], i: number): number[] {
  const r = Math.floor(i / n)
  const c = i % n
  const out: number[] = []
  for (let j = 0; j < n * n; j++) {
    if (j === i) continue
    const rr = Math.floor(j / n)
    const cc = j % n
    if (rr === r || cc === c || grid[j] === grid[i] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) out.push(j)
  }
  return out
}

function quiet(s: GameState): GameState {
  return s.hint || s.focus !== null ? { ...s, hint: null, focus: null } : s
}

/** Quita del historial las casillas que ha marcado el juego: ya no se deshacen. */
function forget(history: Change[], cells: readonly number[]): Change[] {
  if (!history.length || !cells.length) return history
  const gone = new Set(cells)
  return history
    .map((h) => ({ ...h, cells: h.cells.filter(([i]) => !gone.has(i)) }))
    .filter((h) => h.cells.length > 0)
}

export function placeCat(s: GameState, i: number, autoMark: boolean): GameState {
  if (s.status !== 'playing' || s.marks[i] === CAT) return s
  const marks = s.marks.slice()
  if (!isSolution(s, i)) {
    marks[i] = X
    const history = forget(s.history, [i])
    if (s.lives > 0) return { ...quiet(s), marks, history, lives: s.lives - 1, status: 'mistake', wrong: i }
    return { ...quiet(s), marks, history, status: 'lost', wrong: i }
  }
  marks[i] = CAT
  const auto = autoMark ? autoMarkCells(s.n, s.grid, i).filter((j) => marks[j] === EMPTY) : []
  for (const j of auto) marks[j] = X
  const won = s.solution.every(([r, c]) => marks[r * s.n + c] === CAT)
  return { ...quiet(s), marks, history: forget(s.history, [i, ...auto]), status: won ? 'won' : 'playing', wrong: null }
}

/** Multijugador: gatos que confirma el servidor, propios o de un rival. */
export function receiveCats(s: GameState, cells: readonly number[], autoMark: boolean): GameState {
  const fresh = cells.filter((i) => s.marks[i] !== CAT)
  if (!fresh.length) return s
  const marks = s.marks.slice()
  for (const i of fresh) marks[i] = CAT
  const auto = autoMark ? fresh.flatMap((i) => autoMarkCells(s.n, s.grid, i)).filter((j) => marks[j] === EMPTY) : []
  for (const j of auto) marks[j] = X
  return { ...s, marks, history: forget(s.history, [...fresh, ...auto]), wrong: null }
}

/** Multijugador: el servidor dice que ahí no hay gato. */
export function rejectCat(s: GameState, i: number): GameState {
  if (s.marks[i] === CAT) return s
  const marks = s.marks.slice()
  marks[i] = X
  return { ...s, marks, history: forget(s.history, [i]), wrong: i }
}

export function toggleX(s: GameState, i: number): GameState {
  if (s.status !== 'playing' || s.marks[i] === CAT) return s
  const marks = s.marks.slice()
  marks[i] = marks[i] === X ? EMPTY : X
  return { ...quiet(s), marks, history: [...s.history, { stroke: null, cells: [[i, s.marks[i]]] }] }
}

/**
 * Arrastre: pone (on) o quita las X de esas casillas. Las que tienen un gato
 * no cambian. Devuelve el mismo estado si nada cambia. Las llamadas con el
 * mismo stroke son un solo arrastre y se deshacen juntas.
 */
export function setX(s: GameState, cells: readonly number[], on: boolean, stroke: number | null = null): GameState {
  if (s.status !== 'playing') return s
  const want: Mark = on ? X : EMPTY
  let marks: Mark[] | null = null
  const changed: [number, Mark][] = []
  for (const i of cells) {
    if (s.marks[i] === CAT || s.marks[i] === want) continue
    marks ??= s.marks.slice()
    changed.push([i, marks[i]])
    marks[i] = want
  }
  if (!marks) return s
  const last = s.history.at(-1)
  const history =
    stroke !== null && last?.stroke === stroke
      ? [...s.history.slice(0, -1), { stroke, cells: [...last.cells, ...changed] }]
      : [...s.history, { stroke, cells: changed }]
  return { ...quiet(s), marks, history }
}

/** Lo que cambiaría de verdad al deshacer h (un gato puesto después no se toca). */
function pending(s: GameState, h: Change): [number, Mark][] {
  return h.cells.filter(([i, before]) => s.marks[i] !== CAT && s.marks[i] !== before)
}

export function canUndo(s: GameState): boolean {
  return s.status === 'playing' && s.history.some((h) => pending(s, h).length > 0)
}

/** Deshace el último toque o arrastre de X que todavía tenga efecto. */
export function undo(s: GameState): GameState {
  if (!canUndo(s)) return s
  let k = s.history.length - 1
  while (!pending(s, s.history[k]).length) k--
  const marks = s.marks.slice()
  for (const [i, before] of pending(s, s.history[k])) marks[i] = before
  return { ...quiet(s), marks, history: s.history.slice(0, k) }
}

/** Estrellas de una partida ganada. */
export function starsFor(s: GameState, rules: Rules): 1 | 2 | 3 {
  if (s.lives < rules.lives) return 1
  return s.hintsUsed > 0 ? 2 : 3
}

/** El jugador ha visto el aviso del gato equivocado: sigue la partida. */
export function acknowledge(s: GameState): GameState {
  return s.status === 'mistake' ? { ...s, status: 'playing' } : s
}

export function requestHint(s: GameState, rules: Rules): GameState {
  if (s.status !== 'playing') return s
  if (s.hint) {
    // segunda petición de la misma pista: no cuesta tiempo
    if (s.hint.kind === ONE && s.hint.target !== null) return { ...s, focus: s.hint.target }
    if (s.hint.kind === TRIAL && s.hint.target !== null) {
      const marks = s.marks.slice()
      marks[s.hint.target] = X
      return { ...s, marks, history: forget(s.history, [s.hint.target]), hint: null, focus: null }
    }
    return s
  }
  const found = computeHint(s.n, s.grid, s.solution, s.marks)
  const hintsUsed = s.hintsUsed + 1
  return tick({ ...s, hint: found, focus: null, hintsUsed }, hintsUsed * rules.hintCostSeconds)
}

export function dismissHint(s: GameState): GameState {
  return quiet(s)
}

/** Avanza el reloj dt segundos (solo mientras se juega). */
export function tick(s: GameState, dt: number): GameState {
  if (s.status !== 'playing') return s
  const elapsed = s.elapsed + dt
  if (elapsed >= s.timeLimit) return { ...quiet(s), elapsed: s.timeLimit, status: 'timeup' }
  return { ...s, elapsed }
}
