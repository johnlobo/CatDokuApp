/**
 * La canción de los menús: un swing tranquilo de 32 compases (A A' B A'), en Do.
 * Aquí solo están las notas; las toca synth.ts.
 *
 * Melodía: "nota:duración" en corcheas, 8 por compás; "-" es silencio.
 * Bajo: cuatro negras por compás. Acordes: uno o dos por compás.
 */

export const BPM = 112
/** Dónde cae la segunda corchea de cada negra: 0,5 sería sin swing. */
export const SWING = 0.62

const A = [
  'E5:1 G5:1 -:1 E5:1 C5:2 -:1 D#5:1',
  'E5:1 G5:1 -:1 A5:1 G5:2 E5:2',
  'F5:1 A5:1 -:1 F5:1 D5:2 -:1 C#5:1',
  'D5:1 F5:1 -:1 E5:1 D5:2 B4:2',
  'G5:1 B5:1 -:1 G5:1 E5:2 -:1 D#5:1',
  'E5:1 G5:1 -:1 A5:1 C#5:3 -:1',
]
const END_OPEN = ['D5:1 F5:1 A5:1 C6:1 B5:2 G5:1 F5:1', 'E5:3 -:3 D5:1 D#5:1']
const END_CLOSED = ['D5:1 F5:1 A5:1 F5:1 B4:1 D5:1 G5:2', 'C5:3 -:1 G5:1 -:1 C5:2']
const END_LOOP = [END_CLOSED[0], 'C5:3 -:3 D5:1 D#5:1']
const B = [
  'A5:3 G5:1 F5:2 C5:2',
  'G#5:3 G5:1 F5:2 C5:2',
  'G5:3 F#5:1 E5:2 B4:2',
  'C#5:1 E5:1 G5:1 A5:1 G5:2 E5:2',
  'F5:3 E5:1 D5:2 A4:2',
  'F#5:1 A5:1 C6:1 A5:1 F#5:2 D5:2',
  'G5:2 -:1 G5:1 A5:2 B5:1 -:1',
  'D6:1 B5:1 G5:1 F5:1 D5:2 D5:1 D#5:1',
]
export const MELODY = [...A, ...END_OPEN, ...A, ...END_CLOSED, ...B, ...A, ...END_LOOP]

const BASS_A = ['C2 E2 G2 A2', 'A2 G2 E2 C2', 'D2 F2 A2 G#2', 'G2 F2 D2 D#2', 'E2 G2 B2 A#2', 'A2 G2 E2 C#2', 'D2 F2 G2 B2']
const BASS_B = ['F2 A2 C3 A2', 'F2 G#2 C3 G#2', 'E2 G2 B2 A#2', 'A2 G2 E2 C#2', 'D2 F2 A2 F2', 'D2 F#2 A2 F#2', 'G2 D2 G2 A2', 'B2 G2 D2 B2']
export const BASS = [
  ...BASS_A, 'C3 G2 D2 B2',
  ...BASS_A, 'C3 G2 C2 E2',
  ...BASS_B,
  ...BASS_A, 'C3 G2 D2 B2',
]

const VOICINGS: Record<string, string> = {
  C: 'E4 G4 B4',
  C6: 'E4 G4 A4',
  Am: 'C4 E4 G4',
  Dm: 'C4 F4 A4',
  G: 'B3 D4 F4',
  Gsus: 'C4 D4 F4',
  Em: 'B3 D4 G4',
  A: 'C#4 E4 G4',
  F: 'A3 C4 E4',
  Fm: 'G#3 C4 D4',
  D: 'C4 D4 F#4',
}
const CHORDS_A = ['C', 'Am', 'Dm', 'G', 'Em', 'A', 'Dm G']
export const CHORDS = [
  ...CHORDS_A, 'C6 G',
  ...CHORDS_A, 'C6',
  'F', 'Fm', 'Em', 'A', 'Dm', 'D', 'Gsus G', 'G',
  ...CHORDS_A, 'C6 G',
]

export type Voice = 'lead' | 'bass' | 'chord' | 'brush'

/** Una nota de la partitura. Las posiciones son corcheas (0 a 8) dentro del compás. */
export interface ScoreNote {
  voice: Voice
  /** Nota MIDI (69 = La 440). La escobilla no la usa. */
  pitch: number
  bar: number
  from: number
  to: number
  /** Qué parte de su duración suena. */
  gate: number
}

export interface SongNote {
  voice: Voice
  pitch: number
  /** Segundos desde el principio de la canción. */
  time: number
  duration: number
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export function midi(name: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(name)
  if (!m) throw new Error(`nota desconocida: ${name}`)
  return SEMITONES[m[1]] + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1)
}

const BEAT = 60 / BPM
const BAR = BEAT * 4
export const SONG_SECONDS = MELODY.length * BAR

/** La partitura. También la usa music/build.ts para los MIDI y la versión de Amstrad. */
export function score(): ScoreNote[] {
  const out: ScoreNote[] = []
  const add = (voice: Voice, pitch: number, bar: number, from: number, to: number, gate: number) =>
    out.push({ voice, pitch, bar, from, to, gate })

  MELODY.forEach((line, bar) => {
    let k = 0
    for (const token of line.split(' ')) {
      const [name, length] = token.split(':')
      const end = k + Number(length)
      if (name !== '-') add('lead', midi(name), bar, k, end, 0.88)
      k = end
    }
  })
  BASS.forEach((line, bar) => line.split(' ').forEach((name, q) => add('bass', midi(name), bar, q * 2, q * 2 + 2, 0.85)))
  CHORDS.forEach((line, bar) => {
    const names = line.split(' ')
    // Dos golpes cortos: a tiempo y a contratiempo
    for (const [k, half] of [[0, 0], [names.length > 1 ? 5 : 3, 1]])
      for (const name of VOICINGS[names[Math.min(half, names.length - 1)]].split(' ')) add('chord', midi(name), bar, k, k + 1, 0.7)
    for (const k of [2, 3, 6, 7]) add('brush', 0, bar, k, k + 1, k % 2 ? 0.4 : 1)
  })
  return out
}

/** Segundo en que cae la corchea k de un compás, con el swing. */
function at(bar: number, k: number): number {
  return bar * BAR + (Math.floor(k / 2) + (k % 2 ? SWING : 0)) * BEAT
}

export function songNotes(): SongNote[] {
  return score().map(({ voice, pitch, bar, from, to, gate }) => ({
    voice,
    pitch,
    time: at(bar, from),
    duration: (at(bar, to) - at(bar, from)) * gate,
  }))
}
