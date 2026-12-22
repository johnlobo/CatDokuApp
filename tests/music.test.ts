import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { musicFiles } from '../music/files'
import { score } from '../src/audio/song'

const files = musicFiles()

/** Notas [tick, nota] de cada pista de un MIDI, y comprobación de que cada una se cierra. */
function readMidi(data: Buffer): { name: string; notes: [number, number][] }[] {
  expect(data.toString('latin1', 0, 4)).toBe('MThd')
  const tracks = []
  let p = 14
  for (let t = 0; t < data.readUInt16BE(10); t++) {
    expect(data.toString('latin1', p, p + 4)).toBe('MTrk')
    const end = p + 8 + data.readUInt32BE(p + 4)
    p += 8
    let tick = 0
    let name = ''
    const notes: [number, number][] = []
    const open = new Set<number>()
    const number = () => {
      let v = 0
      let b
      do {
        b = data[p++]
        v = (v << 7) | (b & 0x7f)
      } while (b & 0x80)
      return v
    }
    while (p < end) {
      tick += number()
      const status = data[p++]
      if (status === 0xff) {
        const type = data[p++]
        const length = number()
        if (type === 3) name = data.toString('latin1', p, p + length)
        p += length
      } else if (status >> 4 === 0xc) p++
      else {
        const [a] = [data[p], (p += 2)]
        if (status >> 4 === 9) {
          expect(open.has(a)).toBe(false)
          open.add(a)
          notes.push([tick, a])
        } else if (status >> 4 === 8) expect(open.delete(a)).toBe(true)
      }
    }
    expect(p).toBe(end)
    expect(open.size).toBe(0)
    tracks.push({ name, notes })
  }
  expect(p).toBe(data.length)
  return tracks
}

const pitches = (voice: string) => score().filter((n) => n.voice === voice).map((n) => n.pitch)

describe('los ficheros de música', () => {
  it('están al día (si falla: npm run music)', () => {
    for (const [path, data] of Object.entries(files))
      expect(readFileSync(new URL(`../music/${path}`, import.meta.url)).equals(data), path).toBe(true)
  })

  it('el MIDI tiene todas las notas de la partitura', () => {
    const tracks = readMidi(files['midi/catdoku.mid'])
    expect(tracks.map((t) => t.name)).toEqual(['CatDoku', 'Melodia', 'Acordes', 'Bajo', 'Escobilla'])
    expect(tracks[1].notes.map((n) => n[1])).toEqual(pitches('lead'))
    expect(tracks[2].notes).toHaveLength(pitches('chord').length)
    expect(tracks[3].notes.map((n) => n[1])).toEqual(pitches('bass'))
  })

  it('el MIDI para Arkos tiene tres pistas de una voz, en la rejilla de corcheas', () => {
    const tracks = readMidi(files['midi/catdoku-para-arkos.mid'])
    expect(tracks).toHaveLength(3)
    for (const { notes } of tracks) {
      expect(notes.every(([tick]) => tick % 240 === 0)).toBe(true)
      expect(new Set(notes.map(([tick]) => tick)).size).toBe(notes.length)
    }
  })

  it('los MIDI de los efectos se leen enteros', () => {
    const effects = Object.keys(files).filter((path) => path.includes('efecto-'))
    expect(effects).toHaveLength(8)
    for (const path of effects) expect(readMidi(files[path])[1].notes.length).toBeGreaterThan(0)
  })
})
