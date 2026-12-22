import { describe, expect, it } from 'vitest'
import { cueFor } from '../src/audio/cues'
import { BASS, CHORDS, MELODY, midi, SONG_SECONDS, songNotes } from '../src/audio/song'
import { acknowledge, newGame, placeCat, requestHint, setX, tick, toggleX, undo } from '../src/core/game'
import type { Level } from '../src/core/types'

const level: Level = {
  level: 1,
  n: 4,
  regions: [[0, 0, 0, 1], [2, 0, 1, 1], [2, 2, 3, 1], [2, 3, 3, 3]],
  solution: [[1, 0], [3, 1], [0, 2], [2, 3]],
}
const rules = { lives: 1, hintCostSeconds: 15 }
const sol = level.solution.map(([r, c]) => r * 4 + c)
const start = () => newGame(level, 1000, rules)

describe('la canción', () => {
  it('todas las voces tienen los mismos compases y la melodía los llena', () => {
    expect(MELODY.length).toBe(32)
    expect([BASS.length, CHORDS.length]).toEqual([32, 32])
    for (const bar of MELODY) expect(bar.split(' ').reduce((sum, t) => sum + Number(t.split(':')[1]), 0)).toBe(8)
    for (const bar of BASS) expect(bar.split(' ').length).toBe(4)
  })

  it('las notas caben en la canción y en su registro', () => {
    expect(midi('A4')).toBe(69)
    for (const { voice, pitch, time, duration } of songNotes()) {
      expect(duration).toBeGreaterThan(0)
      expect(time + duration).toBeLessThanOrEqual(SONG_SECONDS)
      if (voice === 'lead') expect(pitch).toBeGreaterThanOrEqual(midi('A4'))
      if (voice === 'bass') expect(pitch).toBeLessThanOrEqual(midi('C3'))
    }
  })
})

describe('los efectos', () => {
  const cue = (a: ReturnType<typeof start>, b: ReturnType<typeof start>) => cueFor(a, b)?.sfx
  it('X: poner, quitar, arrastrar y deshacer', () => {
    const s = start()
    const x = toggleX(s, 0)
    expect(cue(s, x)).toBe('mark')
    expect(cue(x, toggleX(x, 0))).toBe('erase')
    expect(cue(s, setX(s, [0, 1], true, 1))).toBe('mark')
    expect(cue(x, undo(x))).toBe('erase')
  })

  it('gato, también cuando AUTO MARK tacha; el último es la victoria', () => {
    const states = [start()]
    for (const i of sol) states.push(placeCat(states.at(-1)!, i, true))
    expect(states.slice(1).map((s, k) => cueFor(states[k], s))).toEqual([
      { sfx: 'cat', cats: 1 },
      { sfx: 'cat', cats: 2 },
      { sfx: 'cat', cats: 3 },
      { sfx: 'win', cats: 4 },
    ])
  })

  it('fallo, derrota y pista', () => {
    const s = start()
    const wrong = placeCat(s, 0, false)
    const again = acknowledge(wrong)
    expect(cue(s, wrong)).toBe('wrong')
    expect(cue(wrong, again)).toBeUndefined()
    const lost = placeCat(again, 1, false)
    expect(cue(again, lost)).toBe('lost')
    expect(cue(lost, start())).toBeUndefined() // reintentar no suena a borrar
    expect(cue(s, requestHint(s, rules))).toBe('hint')
  })

  it('el reloj solo se oye en los últimos 10 segundos, una vez por segundo', () => {
    let s = tick(start(), 985)
    const heard: string[] = []
    while (s.status === 'playing') {
      const next = tick(s, 0.25)
      const c = cue(s, next)
      if (c) heard.push(c)
      s = next
    }
    expect(heard).toEqual([...Array(10).fill('tick'), 'lost'])
  })
})
