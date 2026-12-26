import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { LevelPack } from '../src/core/types'
import { hasGold, isOpen, labelOf, nextLevel, playable, starsOf, totalStars, worldOf, worldsOf } from '../src/core/worlds'
import { EMPTY_PROGRESS, finishLevel, parseProgress, saveResume, type Progress } from '../src/storage'

const pack: LevelPack = JSON.parse(readFileSync(new URL('../public/levels.json', import.meta.url), 'utf8'))
const worlds = worldsOf(pack)
const win = (p: Progress, level: number, stars = 3) => finishLevel(p, level, { time: 600, stars })
const winAll = (p: Progress, levels: number[], stars = 3) => levels.reduce((q, l) => win(q, l, stars), p)
const half = (level: number) => ({ level, marks: [], elapsed: 5, lives: 1, hintsUsed: 0 })

describe('mundos', () => {
  it('hay 200 niveles en 10 mundos, y cada tablero está en un solo sitio', () => {
    expect(pack.worlds.map((w) => w.levels.length)).toEqual(new Array(10).fill(20))
    const all = worlds.flatMap((w) => w.levels)
    expect([...all].sort((a, b) => a - b)).toEqual(pack.levels.map((l) => l.level))
  })

  it('al empezar hay tres niveles abiertos, y solo en el primer mundo', () => {
    const [first] = pack.worlds
    expect([...playable(pack, EMPTY_PROGRESS, worlds[0])]).toEqual(first.levels.slice(0, 3))
    expect(worlds.filter((w) => playable(pack, EMPTY_PROGRESS, w).size).length).toBe(1)
    expect(labelOf(pack, nextLevel(pack, EMPTY_PROGRESS)!)).toBe('1-1')
  })

  it('superar uno abre otro, aunque se deje uno atrás', () => {
    const [a, b, c, d] = pack.worlds[0].levels
    const p = win(EMPTY_PROGRESS, b)
    expect(playable(pack, p, worlds[0])).toEqual(new Set([a, b, c, d]))
    expect(nextLevel(pack, p)).toBe(c)
  })

  it('el botón de jugar sigue con el último que se dejó a medias', () => {
    const [a, , c] = pack.worlds[0].levels
    expect(nextLevel(pack, saveResume(EMPTY_PROGRESS, half(c)))).toBe(c)
    expect(nextLevel(pack, saveResume(win(EMPTY_PROGRESS, a), half(a)))).toBe(pack.worlds[0].levels[1])
  })

  it('un mundo se abre con sus estrellas, o al acabar el anterior', () => {
    const { levels } = pack.worlds[0]
    expect(isOpen(pack, winAll(EMPTY_PROGRESS, levels.slice(0, 9)), worlds[1])).toBe(false)
    expect(isOpen(pack, winAll(EMPTY_PROGRESS, levels.slice(0, 10)), worlds[1])).toBe(true)
    const poor = winAll(EMPTY_PROGRESS, levels, 1)
    expect(totalStars(pack, poor)).toBe(20)
    expect(isOpen(pack, poor, worlds[1])).toBe(true)
    expect(labelOf(pack, nextLevel(pack, poor)!)).toBe('2-1')
  })

  it('con una estrella por nivel se llega siempre al final', () => {
    let p: Progress = EMPTY_PROGRESS
    for (let k = 0; k < pack.levels.length; k++) {
      const next = nextLevel(pack, p)!
      expect(playable(pack, p, worldOf(pack, next)).has(next)).toBe(true)
      p = win(p, next, 1)
    }
    expect(nextLevel(pack, p)).toBeNull()
  })

  it('la medalla se gana con el tiempo de oro o menos', () => {
    const level = pack.levels[0]
    const at = (time: number) => finishLevel(EMPTY_PROGRESS, 1, { time, stars: 1 })
    expect([level.gold, level.gold + 1].map((t) => hasGold(at(t), level))).toEqual([true, false])
    expect(hasGold(EMPTY_PROGRESS, level)).toBe(false)
  })
})

describe('progreso de cuando los niveles iban seguidos', () => {
  const old = (completed: number, extra = {}) => {
    const ids = Array.from({ length: completed }, (_, k) => k + 1)
    const all = (v: number) => Object.fromEntries(ids.map((i) => [i, v]))
    return parseProgress(JSON.stringify({ completed, best: all(600), stars: all(3), ...extra }))
  }

  it('conserva estrellas y sigue con la partida a medias', () => {
    const p = old(40, { resumes: { 41: half(41) } })
    expect(totalStars(pack, p)).toBe(120)
    expect(nextLevel(pack, p)).toBe(41)
    expect(playable(pack, p, worldOf(pack, 40)).has(40)).toBe(true)
  })

  it('un nivel superado sin estrellas guardadas vale una', () => {
    const p = parseProgress(JSON.stringify({ completed: 3, best: { 1: 30 } }))
    expect([1, 2, 3, 4].map((l) => starsOf(p, l))).toEqual([1, 1, 1, 0])
  })

  it('desde cualquier punto queda algo que jugar, y los clásicos superados se pueden repetir', () => {
    for (let k = 0; k <= 200; k++) {
      const p = old(k)
      const next = nextLevel(pack, p)!
      expect(next === null || next > k).toBe(true)
      expect(next).not.toBeNull()
      for (const l of pack.classics) if (l <= k) expect(playable(pack, p, worlds[10]).has(l)).toBe(true)
    }
  })
})
