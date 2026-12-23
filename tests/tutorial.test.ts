import { describe, expect, it } from 'vitest'
import { CAT, X } from '../src/core/types'
import { GRID, LESSONS, lit, marksOf, N, startLesson, tap, textOf, understood } from '../src/core/tutorial'
import { EMPTY_PROGRESS, parseProgress } from '../src/storage'

const pos = (i: number) => [Math.floor(i / N), i % N]
const legal = (a: number, b: number) => {
  const [[ra, ca], [rb, cb]] = [pos(a), pos(b)]
  return GRID[a] !== GRID[b] && ra !== rb && ca !== cb && Math.max(Math.abs(ra - rb), Math.abs(ca - cb)) > 1
}

describe('tutorial', () => {
  it('el tablero tiene cinco regiones de una pieza', () => {
    expect(GRID).toHaveLength(N * N)
    for (let region = 0; region < N; region++) {
      const cells = GRID.flatMap((g, i) => (g === region ? [i] : []))
      const seen = [cells[0]]
      for (const i of seen)
        for (const j of cells) {
          const [[a, b], [c, d]] = [pos(i), pos(j)]
          if (Math.abs(a - c) + Math.abs(b - d) === 1 && !seen.includes(j)) seen.push(j)
        }
      expect(seen).toHaveLength(cells.length)
    }
  })

  it.each(LESSONS.map((l, k) => [l.rule, k] as const))('%s: cada casilla iluminada hace lo que promete', (_, k) => {
    let s = startLesson(k)
    const { cat, attempts } = LESSONS[k]
    for (const attempt of attempts) {
      expect(textOf(s)).toBe(attempt.ask)
      const cells = lit(s)
      expect(cells.length).toBeGreaterThan(0)
      for (const i of cells) {
        expect(legal(cat, i)).toBe(false)
        expect(tap(s, i).clash?.cell).toBe(i)
      }
      const clash = tap(s, cells[0])
      expect(textOf(clash)).toBe(attempt.why)
      expect(marksOf(clash).filter((m) => m === CAT)).toHaveLength(2)
      expect(tap(clash, cells[1])).toBe(clash)
      s = understood(clash)
      for (const i of cells) expect(marksOf(s)[i]).toBe(X)
    }
    // Una casilla tachada vuelve a explicarse sin perder lo avanzado
    const again = tap(s, marksOf(s).indexOf(X))
    expect(again.clash).not.toBeNull()
    expect(understood(again)).toEqual(s)

    const good = lit(s)
    expect(good.length).toBeGreaterThan(0)
    for (const i of good) {
      expect(legal(cat, i)).toBe(true)
      expect(tap(s, i).placed).toBe(i)
    }
    expect(lit(tap(s, good[0]))).toEqual([])
  })

  it('solo sale solo a quien no ha jugado ni lo ha visto', () => {
    expect(parseProgress(null).tutorial).toBe(false)
    expect(parseProgress(JSON.stringify({ music: false })).tutorial).toBe(false)
    expect(parseProgress(JSON.stringify({ ...EMPTY_PROGRESS, tutorial: true })).tutorial).toBe(true)
    expect(parseProgress(JSON.stringify({ completed: 3 })).tutorial).toBe(true)
    expect(parseProgress(JSON.stringify({ daily: { results: { 2: { time: 9 } } } })).tutorial).toBe(true)
  })
})
