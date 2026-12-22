import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { acknowledge, autoMarkCells, canUndo, newGame, placeCat, requestHint, setX, starsFor, tick, toggleX, undo } from '../src/core/game'
import { ONE, TRIAL } from '../src/core/hint'
import type { LevelPack } from '../src/core/types'

const pack: LevelPack = JSON.parse(readFileSync(new URL('../public/levels.json', import.meta.url), 'utf8'))
const rules = { lives: pack.lives, hintCostSeconds: pack.hintCostSeconds }
const level = pack.levels[0]
const n = level.n
const sol = level.solution.map(([r, c]) => r * n + c)
const wrong = [...Array(n * n).keys()].filter((i) => !sol.includes(i))
const start = () => newGame(level, 1000, rules)

describe('partida', () => {
  it('poner todos los gatos de la solución gana', () => {
    let s = start()
    for (const i of sol) s = placeCat(s, i, false)
    expect(s.status).toBe('won')
  })

  it('el primer gato equivocado gasta la vida y deja una X; el segundo termina', () => {
    let s = placeCat(start(), wrong[0], false)
    expect(s.status).toBe('mistake')
    expect(s.lives).toBe(0)
    expect(s.marks[wrong[0]]).toBe(2)
    expect(tick(s, 5).elapsed).toBe(0) // el reloj se para hasta verlo
    s = acknowledge(s)
    s = placeCat(s, wrong[1], false)
    expect(s.status).toBe('lost')
  })

  it('un gato no se quita ni se tacha', () => {
    let s = placeCat(start(), sol[0], false)
    s = toggleX(s, sol[0])
    expect(s.marks[sol[0]]).toBe(1)
  })

  it('las X no se comprueban', () => {
    const s = toggleX(start(), sol[0])
    expect(s.marks[sol[0]]).toBe(2)
    expect(s.status).toBe('playing')
    expect(toggleX(s, sol[0]).marks[sol[0]]).toBe(0)
  })

  it('AUTO MARK tacha fila, columna, región y vecinas', () => {
    const s = placeCat(start(), sol[0], true)
    const cells = autoMarkCells(n, s.grid, sol[0])
    for (const j of cells) expect(s.marks[j]).toBe(2)
    expect(s.marks.filter((m) => m === 2).length).toBe(cells.length)
  })

  it('la pista k suma k * 15 s y repetirla no cuenta', () => {
    let s = requestHint(start(), rules)
    expect(s.elapsed).toBe(15)
    s = requestHint(s, rules)
    expect(s.elapsed).toBe(15)
    s = toggleX(s, wrong.find((i) => s.marks[i] === 0)!)
    s = requestHint(s, rules)
    expect(s.hintsUsed).toBe(2)
    expect(s.elapsed).toBe(45)
  })

  it('pedir dos veces una pista ONE lleva a su casilla; una TRIAL pone la X', () => {
    let s = start()
    for (let guard = 0; guard < 200 && s.status === 'playing'; guard++) {
      s = { ...requestHint(s, rules), elapsed: 0 }
      const h = s.hint!
      if (h.kind === ONE) {
        s = requestHint(s, rules)
        expect(s.focus).toBe(h.target)
        s = placeCat(s, h.target!, true)
      } else if (h.kind === TRIAL) {
        s = requestHint(s, rules)
        expect(s.marks[h.target!]).toBe(2)
      } else {
        for (const i of h.blink) if (!sol.includes(i) && s.marks[i] === 0) s = toggleX(s, i)
        if (s.hint) s = { ...s, hint: null }
      }
    }
    expect(s.status).toBe('won')
  })

  it('al llegar al límite de tiempo la partida termina', () => {
    const s = tick(start(), 1000)
    expect(s.status).toBe('timeup')
  })
})

describe('arrastre', () => {
  it('pone X en las casillas por las que pasa, sin tocar los gatos', () => {
    let s = placeCat(start(), sol[0], false)
    const row = [0, 1, 2, 3, 4].map((c) => Math.floor(sol[0] / n) * n + c)
    s = setX(s, row, true)
    for (const i of row) expect(s.marks[i]).toBe(i === sol[0] ? 1 : 2)
    s = setX(s, row, false)
    for (const i of row) expect(s.marks[i]).toBe(i === sol[0] ? 1 : 0)
  })

  it('no cambia nada si la partida no está en juego', () => {
    const s = { ...start(), status: 'mistake' as const }
    expect(setX(s, [0, 1], true)).toBe(s)
  })
})

describe('deshacer', () => {
  it('deshace los toques de uno en uno, del último al primero', () => {
    let s = toggleX(toggleX(start(), wrong[0]), wrong[1])
    s = undo(s)
    expect([s.marks[wrong[0]], s.marks[wrong[1]]]).toEqual([2, 0])
    s = undo(s)
    expect(s.marks[wrong[0]]).toBe(0)
    expect(canUndo(s)).toBe(false)
    expect(undo(s)).toBe(s)
  })

  it('un arrastre entero se deshace de una vez, sin mezclarse con el anterior', () => {
    let s = setX(start(), [wrong[0]], true, 1)
    s = setX(s, [wrong[1], wrong[2]], true, 2)
    s = setX(s, [wrong[3]], true, 2)
    s = undo(s)
    expect(wrong.slice(0, 4).map((i) => s.marks[i])).toEqual([2, 0, 0, 0])
  })

  it('recupera las X borradas', () => {
    const s = toggleX(toggleX(start(), wrong[0]), wrong[0])
    expect(undo(s).marks[wrong[0]]).toBe(2)
  })

  it('no quita gatos: tras un doble toque no queda nada que deshacer', () => {
    const s = placeCat(toggleX(start(), sol[0]), sol[0], false)
    expect(canUndo(s)).toBe(false)
  })

  it('no quita la X de un gato equivocado', () => {
    const s = acknowledge(placeCat(toggleX(start(), wrong[0]), wrong[0], false))
    expect(canUndo(s)).toBe(false)
    expect(undo(s).marks[wrong[0]]).toBe(2)
  })

  it('no quita las X de AUTO MARK', () => {
    const j = autoMarkCells(n, start().grid, sol[0])[0]
    let s = toggleX(toggleX(start(), j), j) // puesta y borrada antes del gato
    s = undo(placeCat(s, sol[0], true))
    expect(s.marks[j]).toBe(2)
  })
})

describe('estrellas', () => {
  const win = (s: ReturnType<typeof start>) => sol.reduce((g, i) => placeCat(g, i, false), s)
  it('3 sin fallos ni pistas, 2 con pistas, 1 con un fallo', () => {
    const failed = acknowledge(placeCat(start(), wrong[0], false))
    expect(starsFor(win(start()), rules)).toBe(3)
    expect(starsFor(win(requestHint(start(), rules)), rules)).toBe(2)
    expect(starsFor(win(failed), rules)).toBe(1)
  })
})
