/**
 * Los mundos: qué está abierto, qué toca jugar y cuántas estrellas hay. Un tablero se
 * guarda siempre por su número (`level`); el "3-7" que se ve es su sitio en los mundos.
 */
import type { Progress } from '../storage'
import type { LevelPack, PackLevel } from './types'

/** Niveles sin superar que se pueden jugar a la vez en cada mundo. */
export const OPEN = 3

export interface World {
  /** 1..10, o 0 en los clásicos: los 11×11 que hasta la v1.11 eran niveles normales. */
  number: number
  name: string
  /** Estrellas con las que se abre. */
  stars: number
  levels: number[]
}

type Saved = Pick<Progress, 'completed' | 'best' | 'stars' | 'resumes' | 'last'>

export function worldsOf(pack: LevelPack): World[] {
  return [
    ...pack.worlds.map((w, k) => ({ ...w, number: k + 1 })),
    { number: 0, name: 'Clásicos', stars: pack.worlds.length * 30, levels: pack.classics },
  ]
}

/** `completed` viene de cuando los niveles iban seguidos: están superados del 1 a ese. */
export function solved(p: Saved, level: number): boolean {
  return level <= p.completed || p.best[level] !== undefined
}

/** Las estrellas de un nivel. Uno superado antes de que las hubiera vale una. */
export function starsOf(p: Saved, level: number): number {
  return p.stars[level] ?? (solved(p, level) ? 1 : 0)
}

export function hasGold(p: Saved, level: PackLevel): boolean {
  return p.best[level.level] <= level.gold
}

export function totalStars(pack: LevelPack, p: Saved): number {
  return pack.levels.reduce((sum, l) => sum + starsOf(p, l.level), 0)
}

/** Se abre con sus estrellas, o al superar entero el anterior. */
export function isOpen(pack: LevelPack, p: Saved, world: World): boolean {
  if (totalStars(pack, p) >= world.stars) return true
  const before = pack.worlds.at(world.number === 0 ? -1 : world.number - 2)!
  return before.levels.every((l) => solved(p, l))
}

/** Los que se pueden jugar: los superados, los que están a medias y los tres siguientes. */
export function playable(pack: LevelPack, p: Saved, world: World): Set<number> {
  const next = isOpen(pack, p, world) ? world.levels.filter((l) => !solved(p, l)).slice(0, OPEN) : []
  return new Set([...world.levels.filter((l) => solved(p, l) || p.resumes[l]), ...next])
}

export function worldOf(pack: LevelPack, level: number): World {
  return worldsOf(pack).find((w) => w.levels.includes(level))!
}

/** "3-7", o "Clásico 12". */
export function labelOf(pack: LevelPack, level: number): string {
  const world = worldOf(pack, level)
  const place = world.levels.indexOf(level) + 1
  return world.number ? `${world.number}-${place}` : `Clásico ${place}`
}

/** Lo que ofrece el botón de jugar, o null si no queda nada. */
export function nextLevel(pack: LevelPack, p: Saved): number | null {
  const all = worldsOf(pack)
  // Hasta la v1.11 no se guardaba el último: era siempre el siguiente al último superado
  const last = p.last ?? (p.resumes[p.completed + 1] ? p.completed + 1 : null)
  const pending = (w: World) => {
    const can = playable(pack, p, w)
    return w.levels.filter((l) => can.has(l) && !solved(p, l))
  }
  const here = all.findIndex((w) => last !== null && w.levels.includes(last))
  if (here >= 0) {
    const world = all[here]
    const left = pending(world)
    if (left.includes(last!)) return last
    const after = left.find((l) => world.levels.indexOf(l) > world.levels.indexOf(last!))
    if (after ?? left[0]) return after ?? left[0]
  }
  // Los siguientes y, si no, los que se dejaron atrás
  for (const world of [...all.slice(here + 1), ...all]) {
    const left = pending(world)
    if (left.length) return left[0]
  }
  return null
}
