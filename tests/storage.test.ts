import { describe, expect, it } from 'vitest'
import {
  EMPTY_PROGRESS,
  failDaily,
  finishDaily,
  finishLevel,
  parseProgress,
  saveDailyResume,
  saveResume,
  withoutResume,
} from '../src/storage'

const resume = { level: 23, marks: [], elapsed: 40, lives: 1, hintsUsed: 0 }

describe('progreso guardado', () => {
  it('sin datos o con datos rotos empieza de cero', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS)
    expect(parseProgress('{roto')).toEqual(EMPTY_PROGRESS)
  })

  it('conserva el progreso de la v1.1, con su partida a medias', () => {
    const p = parseProgress(JSON.stringify({ completed: 22, best: { 1: 30 }, autoMark: true, resume }))
    expect(p).toEqual({ ...EMPTY_PROGRESS, completed: 22, best: { 1: 30 }, stars: {}, autoMark: true, tutorial: true, resumes: { 23: resume } })
    expect(parseProgress(JSON.stringify(p))).toEqual({ ...p, tutorial: true })
  })

  it('terminar un nivel solo borra su partida a medias', () => {
    const p = { ...EMPTY_PROGRESS, resumes: { 5: { ...resume, level: 5 }, 23: resume } }
    expect(withoutResume(p, 5).resumes).toEqual({ 23: resume })
  })

  it('conserva el progreso de la v1.2, sin retos', () => {
    const old = { completed: 5, best: { 5: 62 }, stars: { 5: 2 }, autoMark: false, resumes: { 6: resume } }
    expect(parseProgress(JSON.stringify(old))).toEqual({ ...EMPTY_PROGRESS, tutorial: true, ...old })
  })

  it('repetir un nivel guarda lo mejor de cada cosa', () => {
    let p = finishLevel(EMPTY_PROGRESS, 1, { time: 50, stars: 1 })
    p = finishLevel(p, 1, { time: 80, stars: 3 })
    expect([p.completed, p.best[1], p.stars[1]]).toEqual([1, 50, 3])
  })

  it('no hay nada que guardar si la partida no ha cambiado', () => {
    const p = saveDailyResume(saveResume(EMPTY_PROGRESS, resume), resume)
    expect(saveResume(p, { ...resume })).toBe(p)
    expect(saveDailyResume(p, { ...resume })).toBe(p)
  })
})

describe('reto diario', () => {
  const result = { time: 90, stars: 3, hintsUsed: 0 }

  it('superado a la primera conserva sus estrellas', () => {
    const p = finishDaily(saveDailyResume(EMPTY_PROGRESS, resume), 2, result)
    expect(p.daily).toEqual({ results: { 2: { time: 90, stars: 3, hints: 0, tries: 1 } }, failed: null, resume: null })
    expect(parseProgress(JSON.stringify(p))).toEqual({ ...p, tutorial: true })
  })

  it('tras perder ese día vale una estrella; al día siguiente no se arrastra', () => {
    const lost = failDaily(failDaily(EMPTY_PROGRESS, 2), 2)
    expect(finishDaily(lost, 2, result).daily.results[2]).toMatchObject({ stars: 1, tries: 3 })
    expect(finishDaily(lost, 3, result).daily.results[3]).toMatchObject({ stars: 3, tries: 1 })
  })

  it('el primer resultado del día es el que vale', () => {
    const p = finishDaily(EMPTY_PROGRESS, 2, result)
    expect(finishDaily(p, 2, { ...result, time: 10 })).toBe(p)
  })
})
