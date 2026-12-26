/** Casilla: 0 vacía, 1 gato, 2 X (nota del jugador). */
export type Mark = 0 | 1 | 2
export const EMPTY = 0
export const CAT = 1
export const X = 2

export interface Level {
  level: number
  n: number
  /** n filas de n regiones (0..n-1). */
  regions: number[][]
  /** Gatos de la solución, [fila, columna], por orden de columna. */
  solution: [number, number][]
}

/** Un tablero de levels.json, con sus medidas de dificultad. */
export interface PackLevel extends Level {
  technique: number
  t4: number
  steps: number
  source: string
  /** Segundos: con este tiempo o menos se gana la medalla de oro. */
  gold: number
}

export interface LevelPack {
  version: number
  hintCostSeconds: number
  lives: number
  /** Segundos antes de "Tiempo agotado", por tamaño del tablero. */
  limits: Record<number, number>
  /** Los niveles de cada mundo, en orden y por su número. `stars` son las que lo abren. */
  worlds: { name: string; stars: number; levels: number[] }[]
  /** Los que ya no están en ningún mundo. */
  classics: number[]
  /** El tablero número k está en k - 1. */
  levels: PackLevel[]
}
