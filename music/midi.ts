/** Ficheros MIDI de tipo 1, con una pista por instrumento. */

export const PPQ = 480

export interface MidiNote {
  /** Comienzo y final, en ticks. */
  on: number
  off: number
  pitch: number
  velocity: number
  /** Nota a la que se desliza (con pitch bend, hasta 12 semitonos). */
  slideTo?: number
}

export interface MidiTrack {
  name: string
  channel: number
  /** Instrumento General MIDI, desde 0. */
  program: number
  notes: MidiNote[]
}

const BEND_RANGE = 12

function varLength(value: number): number[] {
  const out = [value & 0x7f]
  while ((value >>= 7)) out.unshift((value & 0x7f) | 0x80)
  return out
}

/** order: a igual tick, primero los finales de nota, luego los ajustes y luego los comienzos. */
type Event = { tick: number; order: number; bytes: number[] }

function chunk(id: string, data: number[]): Buffer {
  const head = Buffer.alloc(8)
  head.write(id, 'latin1')
  head.writeUInt32BE(data.length, 4)
  return Buffer.concat([head, Buffer.from(data)])
}

function track(name: string, events: Event[], end: number): Buffer {
  const text = [...Buffer.from(name, 'latin1')]
  const data = [0, 0xff, 0x03, ...varLength(text.length), ...text]
  let now = 0
  for (const e of events.toSorted((a, b) => a.tick - b.tick || a.order - b.order)) {
    data.push(...varLength(e.tick - now), ...e.bytes)
    now = e.tick
  }
  data.push(...varLength(Math.max(0, end - now)), 0xff, 0x2f, 0)
  return chunk('MTrk', data)
}

function bend(channel: number, semitones: number): number[] {
  const value = Math.max(0, Math.min(16383, Math.round(8192 + (semitones / BEND_RANGE) * 8192)))
  return [0xe0 | channel, value & 0x7f, value >> 7]
}

/**
 * El tempo va en una pista propia, como es costumbre. Con `compact` va en la del
 * primer instrumento: Arkos Tracker gasta un canal por pista, aunque esté vacía.
 */
export function midiFile(title: string, bpm: number, tracks: MidiTrack[], end: number, compact = false): Buffer {
  const tempo = Math.round(60_000_000 / bpm)
  const setup: Event[] = [
    { tick: 0, order: 0, bytes: [0xff, 0x51, 3, tempo >> 16, (tempo >> 8) & 0xff, tempo & 0xff] },
    { tick: 0, order: 0, bytes: [0xff, 0x58, 4, 4, 2, 24, 8] }, // compás de 4/4
  ]
  const body = tracks.map(({ name, channel, program, notes }, index) => {
    const events: Event[] = [...(compact && index === 0 ? setup : []), { tick: 0, order: 1, bytes: [0xc0 | channel, program] }]
    const slides = notes.some((n) => n.slideTo !== undefined && n.slideTo !== n.pitch)
    if (slides)
      for (const [control, value] of [[101, 0], [100, 0], [6, BEND_RANGE], [38, 0]])
        events.push({ tick: 0, order: 1, bytes: [0xb0 | channel, control, value] })
    for (const n of notes) {
      const distance = (n.slideTo ?? n.pitch) - n.pitch
      if (slides) {
        const steps = distance ? 16 : 0
        for (let k = 0; k <= steps; k++)
          events.push({ tick: Math.round(n.on + ((n.off - n.on) * k) / (steps + 1)), order: 1, bytes: bend(channel, steps ? (distance * k) / steps : 0) })
      }
      events.push({ tick: n.on, order: 2, bytes: [0x90 | channel, n.pitch, n.velocity] })
      events.push({ tick: n.off, order: 0, bytes: [0x80 | channel, n.pitch, 0] })
    }
    return track(name, events, end)
  })
  const header = [0, 1, 0, body.length + (compact ? 0 : 1), PPQ >> 8, PPQ & 0xff]
  return Buffer.concat([chunk('MThd', header), ...(compact ? [] : [track(title, setup, end)]), ...body])
}
