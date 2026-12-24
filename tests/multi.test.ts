import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { canUndo, newGame, receiveCats, rejectCat, toggleX, undo } from '../src/core/game'
import { CAT, EMPTY, X, type LevelPack } from '../src/core/types'
import { parsePlayer } from '../src/net/home'
import { parseSaved } from '../src/net/saved'
import { onlineText } from '../src/ui/Friends'
import { MODES, RULES } from '../src/net/catdoku'
import { describe as modeText, withMode } from '../src/ui/modes'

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
    const good = { nick: 'Ana', options: { mode: 'conquest', n: 9, wins: 4 }, bots: { count: 3, level: 2 }, seat: { code: 'K7PQM', token: 't', at: 1 } }
    expect(parseSaved(JSON.stringify(good))).toEqual(good)
    for (const raw of [null, '{', '5', '{"options":{"mode":"coop","n":6,"wins":1}}', '{"options":{"mode":"x","n":7,"wins":5},"seat":{"code":1},"bots":{"count":9,"level":4}}'])
      expect(parseSaved(raw)).toEqual({ nick: '', options: { mode: 'race', n: 7, wins: 2 }, bots: { count: 1, level: 1 }, seat: null })
  })
})

describe('compañeros', () => {
  it('la clave del móvil solo vale entera', () => {
    const key = 'k'.repeat(43)
    expect(parsePlayer(JSON.stringify({ key }))).toEqual({ key, hidden: false })
    expect(parsePlayer(JSON.stringify({ key, hidden: true }))?.hidden).toBe(true)
    for (const raw of [null, '{', '{"key":5}', '{"key":"corta"}']) expect(parsePlayer(raw)).toBeNull()
  })

  it('el menú dice quién está', () => {
    const friend = (nick: string, state: 'on' | 'busy' | 'off') => ({ pid: nick, nick, state, won: 0, lost: 0 })
    expect(onlineText([friend('Beto', 'off')])).toBeNull()
    expect(onlineText([friend('Beto', 'busy'), friend('Ana', 'off')])).toBe('Beto está en línea')
    expect(onlineText([friend('Beto', 'on'), friend('Ana', 'busy')])).toBe('2 compañeros en línea')
  })
})

describe('modos', () => {
  it('al cambiar de modo, el tamaño siempre vale', () => {
    for (const mode of MODES)
      for (const n of [6, 7, 8, 9, 10, 11]) {
        const next = withMode({ mode: 'race', n, wins: 3 }, mode)
        expect(RULES[mode].sizes).toContain(next.n)
        expect(next).toMatchObject({ mode, wins: 3 })
      }
  })

  it('solo se habla de rondas en los modos que las tienen', () => {
    expect(modeText({ mode: 'marathon', n: 7, wins: 2 })).toBe('Maratón · 7×7 · gana quien llegue a 2 rondas')
    expect(modeText({ mode: 'coop', n: 11, wins: 1 })).toBe('Cooperativo · 11×11')
  })
})
