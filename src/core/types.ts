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

/** Un nivel de levels.json, con su tramo y sus medidas de dificultad. */
export interface PackLevel extends Level {
  tier: number
  technique: number
  t4: number
  steps: number
  source: string
}

export interface Tier {
  tier: number
  name: string
  n: number
  count: number
  /** Segundos antes de "Tiempo agotado". */
  timeLimit: number
  firstLevel: number
}

export interface LevelPack {
  version: number
  hintCostSeconds: number
  lives: number
  tiers: Tier[]
  levels: PackLevel[]
}
