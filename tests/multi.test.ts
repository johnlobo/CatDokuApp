import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canUndo, newGame, receiveCats, rejectCat, toggleX, undo } from '../src/core/game'
import { CAT, EMPTY, X, type LevelPack } from '../src/core/types'
import { parseSaved } from '../src/net/saved'

const pack: LevelPack = JSON.parse(readFileSync(new URL('../public/levels.json', import.meta.url), 'utf8'))
// Como en una partida: la app no conoce la solución
const start = () => newGame({ ...pack.levels[0], solution: [] }, Infinity, { lives: 0, hintCostSeconds: 0 })

describe('tablero multijugador', () => {
  it('pone los gatos que confirma el servidor, y con auto marcado sus X', () => {
    const s = receiveCats(start(), [0], false)
    expect(s.marks.filter((m) => m !== EMPTY)).toEqual([CAT])
    expect(s.status).toBe('playing')
    const auto = receiveCats(start(), [0], true)
    expect(auto.marks[1]).toBe(X)
    expect(auto.marks[auto.n + 1]).toBe(X)
    expect(receiveCats(auto, [0], true)).toBe(auto)
  })

  it('un gato pisa una X propia, y deshacer ya no la devuelve', () => {
    const s = receiveCats(toggleX(start(), 7), [7], false)
    expect(s.marks[7]).toBe(CAT)
    expect(canUndo(s)).toBe(false)
    expect(undo(s).marks[7]).toBe(CAT)
  })

  it('un fallo deja una X que no se deshace, y no quita gatos', () => {
    const s = rejectCat(toggleX(start(), 3), 3)
    expect(s.marks[3]).toBe(X)
    expect(s.wrong).toBe(3)
    expect(canUndo(s)).toBe(false)
    const cat = receiveCats(start(), [3], false)
    expect(rejectCat(cat, 3)).toBe(cat)
  })
})

describe('lo guardado', () => {
  it('recupera lo bueno y descarta lo que no vale', () => {
    const good = { nick: 'Ana', options: { mode: 'conquest', n: 9, rounds: 5 }, seat: { code: 'K7PQM', token: 't', at: 1 } }
    expect(parseSaved(JSON.stringify(good))).toEqual(good)
    for (const raw of [null, '{', '5', '{"options":{"mode":"x","n":7,"rounds":1},"seat":{"code":1}}'])
      expect(parseSaved(raw)).toEqual({ nick: '', options: { mode: 'race', n: 7, rounds: 3 }, seat: null })
  })
})
