/** El contenido de los ficheros de música: MIDI y canciones de Arkos Tracker 3. */
import { BPM, MELODY, score, SWING, type ScoreNote } from '../src/audio/song.ts'
import { arkosNote, ayPeriod, songXml, zipOne, type Cell, type Instrument, type Pattern, type Step } from './arkos.ts'
import { EFFECTS, type Effect, type Segment } from './effects.ts'
import { midiFile, PPQ, type MidiNote } from './midi.ts'

const BARS = MELODY.length
const notes = score()

// ---------- MIDI ----------

const CLOSED_HAT = 42

/**
 * La canción en MIDI. Con `arkos`, preparada para importarla en Arkos Tracker 3:
 * sin swing (allí va en la velocidad), tres pistas de una sola voz (de cada acorde,
 * la nota grave: el resto lo pone un arpegio), sin escobilla y una octava más
 * abajo, porque el importador la sube.
 */
function songMidi(arkos: boolean): Buffer {
  const swing = arkos ? 0.5 : SWING
  const lowest = (n: ScoreNote) =>
    !notes.some((m) => m.voice === 'chord' && m.bar === n.bar && m.from === n.from && m.pitch < n.pitch)
  const tick = (bar: number, k: number) => Math.round((bar * 4 + Math.floor(k / 2) + (k % 2 ? swing : 0)) * PPQ)
  const track = (voice: ScoreNote['voice'], name: string, channel: number, program: number, velocity: number) => ({
    name,
    channel,
    program,
    notes: notes
      .filter((n) => n.voice === voice && (!arkos || voice !== 'chord' || lowest(n)))
      .map((n): MidiNote => {
        const on = tick(n.bar, n.from)
        const off = Math.round(on + (tick(n.bar, n.to) - on) * n.gate)
        return { on, off, pitch: voice === 'brush' ? CLOSED_HAT : n.pitch - (arkos ? 12 : 0), velocity }
      }),
  })
  return midiFile(
    'CatDoku',
    BPM,
    [
      track('lead', 'Melodia', 0, 80, 100), // onda cuadrada
      track('chord', 'Acordes', 1, 80, 60),
      track('bass', 'Bajo', 2, 38, 90),
      ...(arkos ? [] : [track('brush', 'Escobilla', 9, 0, 50)]),
    ],
    BARS * 4 * PPQ,
    arkos,
  )
}

/** A 125 pulsos por minuto y 24 pasos por negra, un paso de 1/50 s son 20 ticks. */
const EFFECT_BPM = 125
const TICKS = (PPQ * EFFECT_BPM) / 60 / 50

function effectMidi(effect: Effect): Buffer {
  const toMidi = (s: Segment, pitch: number, slideTo?: number): MidiNote => ({
    on: s.at * TICKS,
    off: (s.at + s.length) * TICKS,
    pitch,
    velocity: Math.min(127, Math.max(...s.volume) * 8),
    slideTo,
  })
  const tones = effect.segments.filter((s) => s.pitch)
  const hiss = effect.segments.filter((s) => s.noise)
  return midiFile(
    `CatDoku - ${effect.name}`,
    EFFECT_BPM,
    [
      { name: effect.name, channel: 0, program: 80, notes: tones.map((s) => toMidi(s, s.pitch![0], s.pitch![1])) },
      ...(hiss.length ? [{ name: 'Ruido', channel: 9, program: 0, notes: hiss.map((s) => toMidi(s, CLOSED_HAT)) }] : []),
    ],
    Math.max(...effect.segments.map((s) => s.at + s.length)) * TICKS,
  )
}

// ---------- Arkos Tracker 3 ----------

const tones = (volumes: number[], extra: (k: number) => Partial<Step> = () => ({})): Step[] =>
  volumes.map((volume, k) => ({ volume, tone: true, ...extra(k) }))

/** Vibrato de las notas largas: un ciclo de 9 pasos (5,5 Hz) sobre el periodo. */
const VIBRATO = [0, 1, 1, 1, 0, -1, -1, -1, 0]
const HIT = [11, 11, 10, 9, 9, 8, 7, 6, 4, 2]
const LEAD = 1
const LEAD_LONG = 2
const BASS_LINE = 3
const CHORD = 4
const CHORD_BRUSH = 5
const BRUSH = 6
const instruments: Instrument[] = [
  { name: 'Melodia', steps: tones([14, 15, 14, 14, 13, 13, 12, 12, 12, 11, 11, 11, 10, 10, 10, 9]), loop: 15 },
  {
    name: 'Melodia larga',
    steps: [...tones([14, 15, 14, 14, 13, 13, 13, 12, 12, 12, 12]), ...tones(VIBRATO.map(() => 11), (k) => ({ detune: VIBRATO[k] }))],
    loop: 11,
  },
  { name: 'Bajo', steps: tones([13, 14, 13, 13, 12, 12, 11, 11, 11, 10, 10, 10, 9, 9, 9, 9, 8, 8, 8, 7, 7, 6, 5, 3]) },
  { name: 'Acorde', steps: tones(HIT) },
  { name: 'Acorde y escobilla', steps: tones(HIT, (k) => (k < 2 ? { noise: 1 } : {})) },
  { name: 'Escobilla', steps: [8, 6, 3].map((volume) => ({ volume, tone: false, noise: 1 })) },
]

/** Compases por patrón: con dos se comparten más pistas entre las repeticiones. */
const PATTERN_BARS = 2
/** Pasos de 1/50 s de cada corchea: 27 por negra (111 pulsos por minuto) con el swing de la app. */
const SPEEDS = [17, 10]

const arpeggios: { name: string; values: number[] }[] = []
function arpeggioFor(pitches: number[]): number {
  const values = pitches.map((p) => p - pitches[0])
  const name = values.join('-')
  const found = arpeggios.findIndex((a) => a.name === name)
  return (found >= 0 ? found : arpeggios.push({ name, values }) - 1) + 1
}

function pattern(first: number): Pattern {
  const inside = notes.filter((n) => n.bar >= first && n.bar < first + PATTERN_BARS)
  const line = (n: ScoreNote) => (n.bar - first) * 8 + n.from
  const voice = (name: ScoreNote['voice']) => inside.filter((n) => n.voice === name)
  const height = PATTERN_BARS * 8

  // Canal A: la melodía, con un corte en los silencios
  const lead: Cell[] = []
  for (const n of voice('lead')) {
    lead.push({ line: line(n), note: arkosNote(n.pitch), instrument: n.to - n.from >= 2 ? LEAD_LONG : LEAD })
    const end = line(n) + n.to - n.from
    if (end < height && !voice('lead').some((m) => line(m) === end)) lead.push({ line: end, note: arkosNote(n.pitch), instrument: 0 })
  }
  // Canal B: cada acorde en una sola voz, a una nota por paso, y la escobilla en los huecos
  const middle: Cell[] = []
  for (let l = 0; l < height; l++) {
    const chord = voice('chord').filter((n) => line(n) === l).map((n) => n.pitch)
    const brush = voice('brush').some((n) => line(n) === l)
    if (chord.length)
      middle.push({ line: l, note: arkosNote(chord[0]), instrument: brush ? CHORD_BRUSH : CHORD, arpeggio: arpeggioFor(chord) })
    else if (brush) middle.push({ line: l, note: arkosNote(60), instrument: BRUSH })
  }
  // Canal C: el bajo
  const low = voice('bass').map((n): Cell => ({ line: line(n), note: arkosNote(n.pitch), instrument: BASS_LINE }))
  return { tracks: [lead, middle, low], height }
}

function songAks(): Buffer {
  const patterns: Pattern[] = []
  const seen: string[] = []
  const positions = Array.from({ length: BARS / PATTERN_BARS }, (_, k) => {
    const p = pattern(k * PATTERN_BARS)
    const id = JSON.stringify(p)
    if (!seen.includes(id)) {
      seen.push(id)
      patterns.push(p)
    }
    return seen.indexOf(id)
  })
  const xml = songXml({
    title: 'CatDoku',
    comment: 'Cancion de los menus de CatDokuApp. Generada por music/build.ts.',
    instruments,
    arpeggios,
    patterns,
    positions,
    speeds: SPEEDS,
  })
  return zipOne('catdoku.aks', xml)
}

function effectInstrument(effect: Effect): Instrument {
  const length = Math.max(...effect.segments.map((s) => s.at + s.length))
  const steps: Step[] = Array.from({ length }, () => ({ volume: 0, tone: false }))
  const mix = ([from, to]: [number, number], k: number, count: number) => (count < 2 ? from : from + ((to - from) * k) / (count - 1))
  for (const s of effect.segments)
    for (let k = 0; k < s.length; k++)
      steps[s.at + k] = {
        volume: Math.round(mix(s.volume, k, s.length)),
        tone: !!s.pitch,
        noise: s.noise,
        period: s.pitch && ayPeriod(mix(s.pitch, k, s.length)),
      }
  return { name: effect.name, steps, sfx: true }
}

function effectsAks(): Buffer {
  // Un patrón que toca cada efecto, para oírlos al abrir el fichero
  const cells = EFFECTS.map((_, k): Cell => ({ line: k * 12, note: arkosNote(60), instrument: k + 1 }))
  const xml = songXml({
    title: 'CatDoku - efectos',
    comment: 'Efectos de CatDokuApp. Generados por music/build.ts.',
    instruments: EFFECTS.map(effectInstrument),
    arpeggios: [],
    patterns: [{ tracks: [cells, [], []], height: EFFECTS.length * 12 }],
    positions: [0],
    speeds: [6],
  })
  return zipOne('catdoku-efectos.aks', xml)
}

/** Ruta (desde music/) y contenido de cada fichero. */
export function musicFiles(): Record<string, Buffer> {
  return {
    'midi/catdoku.mid': songMidi(false),
    'midi/catdoku-para-arkos.mid': songMidi(true),
    ...Object.fromEntries(EFFECTS.map((effect) => [`midi/efecto-${effect.name}.mid`, effectMidi(effect)])),
    'cpc/catdoku.aks': songAks(),
    'cpc/catdoku-efectos.aks': effectsAks(),
  }
}
