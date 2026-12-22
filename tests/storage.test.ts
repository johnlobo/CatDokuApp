import { describe, expect, it } from 'vitest'
import { EMPTY_PROGRESS, parseProgress, withoutResume } from '../src/storage'

const resume = { level: 23, marks: [], elapsed: 40, lives: 1, hintsUsed: 0 }

describe('progreso guardado', () => {
  it('sin datos o con datos rotos empieza de cero', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS)
    expect(parseProgress('{roto')).toEqual(EMPTY_PROGRESS)
  })

  it('conserva el progreso de la v1.1, con su partida a medias', () => {
    const p = parseProgress(JSON.stringify({ completed: 22, best: { 1: 30 }, autoMark: true, resume }))
    expect(p).toEqual({ completed: 22, best: { 1: 30 }, stars: {}, autoMark: true, resumes: { 23: resume } })
    expect(parseProgress(JSON.stringify(p))).toEqual(p)
  })

  it('terminar un nivel solo borra su partida a medias', () => {
    const p = { ...EMPTY_PROGRESS, resumes: { 5: { ...resume, level: 5 }, 23: resume } }
    expect(withoutResume(p, 5).resumes).toEqual({ 23: resume })
  })
})
