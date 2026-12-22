import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bestStreak, dailyLevel, dayLabel, dayNumber, shareText, streak, untilNext, type DailyPack } from '../src/core/daily'
import { newGame, placeCat } from '../src/core/game'

const pack: DailyPack = JSON.parse(readFileSync(new URL('../public/daily.json', import.meta.url), 'utf8'))
const won = { time: 90, stars: 3, hints: 0, tries: 1 }
const done = (...days: number[]) => Object.fromEntries(days.map((d) => [d, won]))

describe('el reto de cada día', () => {
  it('cuenta días de calendario, sea la hora que sea y con cambios de hora', () => {
    expect(dayNumber('2026-12-21', new Date(2026, 11, 21, 0, 0))).toBe(1)
    expect(dayNumber('2026-12-21', new Date(2026, 11, 21, 23, 59))).toBe(1)
    expect(dayNumber('2026-12-21', new Date(2026, 11, 22, 0, 0))).toBe(2)
    for (let k = 0; k < 800; k++) expect(dayNumber('2026-12-21', new Date(2026, 11, 21 + k, 12))).toBe(k + 1)
  })

  it('la fecha de cada número es la suya', () => {
    expect(dayLabel('2026-12-21', 1)).toBe('21 dic')
    expect(dayLabel('2026-12-21', 12)).toBe('1 ene')
  })

  it('todos los tableros se ganan con su solución', () => {
    for (let day = 1; day <= pack.boards.length; day++) {
      const level = dailyLevel(pack, day)
      let s = newGame(level, 1000, { lives: 1, hintCostSeconds: 15 })
      expect(s.grid.length).toBe(level.n * level.n)
      for (const [r, c] of level.solution) s = placeCat(s, r * level.n + c, false)
      expect(s.status).toBe('won')
    }
  })

  it('al acabarse la lista vuelve a empezar, en el mismo día de la semana', () => {
    const count = pack.boards.length
    expect(count % 7).toBe(0)
    expect(dailyLevel(pack, count + 3).regions).toEqual(dailyLevel(pack, 3).regions)
  })

  it('el siguiente llega a medianoche', () => {
    expect(untilNext(new Date(2026, 11, 22, 23, 30))).toBe(30 * 60_000)
  })
})

describe('racha', () => {
  it('sigue viva hasta que acaba el día de hoy', () => {
    expect(streak(done(3, 4, 5), 5)).toBe(3)
    expect(streak(done(3, 4, 5), 6)).toBe(3)
    expect(streak(done(3, 4, 5), 7)).toBe(0)
    expect(streak({}, 5)).toBe(0)
  })

  it('la mejor es la más larga, aunque sea antigua', () => {
    expect(bestStreak(done(1, 2, 3, 6, 7))).toBe(3)
    expect(bestStreak({})).toBe(0)
  })
})

describe('compartir', () => {
  const base = { day: 2, date: '22 dic', n: 7, streak: 1, url: 'https://ejemplo.test/' }
  it('resume el resultado', () => {
    expect(shareText({ ...base, result: won })).toBe(
      '🐱 CatDoku diario n.º 2 · 22 dic\n⭐⭐⭐ 1:30 · 7×7 · sin pistas\nhttps://ejemplo.test/',
    )
  })
  it('cuenta pistas, intentos y racha', () => {
    const text = shareText({ ...base, streak: 5, result: { time: 605, stars: 1, hints: 2, tries: 3 } })
    expect(text).toContain('⭐ 10:05 · 7×7 · 2 pistas · intento 3')
    expect(text).toContain('Racha: 5 días')
  })
})
