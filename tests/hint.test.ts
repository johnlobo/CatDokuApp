import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyHint, hint, NONE, type Hint } from '../src/core/hint'
import type { LevelPack, Mark } from '../src/core/types'

const pack: LevelPack = JSON.parse(readFileSync(new URL('../public/levels.json', import.meta.url), 'utf8'))
interface Case {
  marks: Mark[]
  kind: number
  target: number | null
  blink: number[]
  family?: number
  fit?: { k: number; a: number; b: number }
}
const fixtures: { boards: { level: number; cases: Case[]; solve: Case[] }[] } = JSON.parse(
  readFileSync(new URL('./fixtures/hints.json', import.meta.url), 'utf8'),
)

function expected(c: Case) {
  const out: Record<string, unknown> = { kind: c.kind, target: c.target, blink: c.blink }
  if (c.family !== undefined) out.family = c.family
  if (c.fit) out.fit = c.fit
  return out
}

function actual(h: Hint) {
  const out: Record<string, unknown> = { kind: h.kind, target: h.target, blink: h.blink }
  if (h.family !== undefined) out.family = h.family
  if (h.fit) out.fit = h.fit
  return out
}

describe('las pistas coinciden con hint_model.py', () => {
  for (const board of fixtures.boards) {
    const level = pack.levels[board.level - 1]
    const grid = level.regions.flat()
    it(`nivel ${board.level} (${level.n}x${level.n}): estados aleatorios`, () => {
      for (const c of board.cases) expect(actual(hint(level.n, grid, level.solution, c.marks))).toEqual(expected(c))
    })
    if (board.solve.length) {
      it(`nivel ${board.level} (${level.n}x${level.n}): resuelto con sus pistas`, () => {
        const marks = new Array<Mark>(level.n * level.n).fill(0)
        for (const c of board.solve) {
          expect(marks).toEqual(c.marks)
          const h = hint(level.n, grid, level.solution, marks)
          expect(actual(h)).toEqual(expected(c))
          if (h.kind === NONE) break
          applyHint(level.n, grid, marks, h)
        }
      })
    }
  }
})
