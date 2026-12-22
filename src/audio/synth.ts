/**
 * Los sonidos, sintetizados con Web Audio al estilo del chip AY del Amstrad CPC:
 * ondas de pulso y ruido. No hay ficheros de audio.
 */
import { SONG_SECONDS, songNotes, type SongNote } from './song'

export type Sfx = 'mark' | 'erase' | 'cat' | 'wrong' | 'hint' | 'tick' | 'win' | 'lost'

const hz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12)

/** Onda de pulso con el ciclo dado (0,5 = cuadrada). */
function pulse(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const size = 32
  const real = new Float32Array(size)
  const imag = new Float32Array(size)
  for (let k = 1; k < size; k++) {
    real[k] = (2 / (k * Math.PI)) * Math.sin(2 * Math.PI * k * duty)
    imag[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * Math.PI * k * duty))
  }
  return ctx.createPeriodicWave(real, imag)
}

interface Kit {
  thin: PeriodicWave
  square: PeriodicWave
  noise: AudioBuffer
}

const kits = new WeakMap<BaseAudioContext, Kit>()

function kitOf(ctx: BaseAudioContext): Kit {
  let kit = kits.get(ctx)
  if (!kit) {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    kit = { thin: pulse(ctx, 0.25), square: pulse(ctx, 0.5), noise }
    kits.set(ctx, kit)
  }
  return kit
}

/** Volumen de una nota: ataque corto, caída hasta `sustain` y apagado sin chasquido. */
function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, duration: number, volume: number, sustain = 0.6): GainNode {
  const gain = ctx.createGain()
  const attack = Math.min(0.008, duration / 4)
  gain.gain.value = 0 // por defecto vale 1: se colaría un chasquido justo antes de t
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + attack)
  gain.gain.linearRampToValueAtTime(volume * sustain, t + duration)
  gain.gain.linearRampToValueAtTime(0, t + duration + 0.03)
  gain.connect(out)
  return gain
}

function filter(ctx: BaseAudioContext, out: AudioNode, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  node.connect(out)
  return node
}

/** Una nota. Sin `wave`, onda triangular. */
function tone(
  ctx: BaseAudioContext,
  out: AudioNode,
  o: { wave: PeriodicWave | null; pitch: number; to?: number; t: number; duration: number; volume: number; sustain?: number },
): OscillatorNode {
  const osc = ctx.createOscillator()
  if (o.wave) osc.setPeriodicWave(o.wave)
  else osc.type = 'triangle'
  osc.frequency.setValueAtTime(hz(o.pitch), o.t)
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(hz(o.to), o.t + o.duration)
  osc.connect(envelope(ctx, out, o.t, o.duration, o.volume, o.sustain))
  osc.start(o.t)
  osc.stop(o.t + o.duration + 0.05)
  return osc
}

function noise(ctx: BaseAudioContext, out: AudioNode, t: number, duration: number, volume: number): void {
  const source = ctx.createBufferSource()
  source.buffer = kitOf(ctx).noise
  source.connect(envelope(ctx, out, t, duration, volume, 0.1))
  source.start(t, Math.random() * 0.5, duration + 0.05)
}

/** Un maullido corto: el tono sube y baja mientras el filtro "abre y cierra la boca". */
function meow(ctx: BaseAudioContext, out: AudioNode, t: number, pitch: number): void {
  const mouth = filter(ctx, out, 'bandpass', 900, 1.6)
  mouth.frequency.setValueAtTime(800, t)
  mouth.frequency.linearRampToValueAtTime(2400, t + 0.1)
  mouth.frequency.linearRampToValueAtTime(900, t + 0.3)
  const osc = tone(ctx, mouth, { wave: kitOf(ctx).thin, pitch: pitch - 4, t, duration: 0.27, volume: 0.5, sustain: 0.35 })
  osc.frequency.linearRampToValueAtTime(hz(pitch), t + 0.09)
  osc.frequency.linearRampToValueAtTime(hz(pitch - 6), t + 0.3)
}

const SCALE = [0, 2, 4, 7, 9] // pentatónica: cualquier orden suena bien
const step = (k: number) => SCALE[k % 5] + 12 * Math.floor(k / 5)

/**
 * Programa un efecto en el instante t y devuelve cuánto dura. `count` es cuántos
 * gatos hay: el maullido sube con cada uno y la fanfarria tiene una nota por gato.
 */
export function playSfx(ctx: BaseAudioContext, out: AudioNode, sfx: Sfx, t: number, count = 0): number {
  const { thin, square } = kitOf(ctx)
  switch (sfx) {
    case 'mark':
      tone(ctx, out, { wave: null, pitch: 84, to: 79, t, duration: 0.035, volume: 0.28, sustain: 0.2 })
      noise(ctx, filter(ctx, out, 'highpass', 3000), t, 0.02, 0.1)
      return 0.06
    case 'erase':
      tone(ctx, out, { wave: null, pitch: 72, to: 65, t, duration: 0.05, volume: 0.28, sustain: 0.2 })
      return 0.08
    case 'cat':
      meow(ctx, out, t, 74 + step(Math.min(count, 11) - 1) / 2)
      return 0.32
    case 'wrong': {
      const soft = filter(ctx, out, 'lowpass', 1400)
      tone(ctx, soft, { wave: square, pitch: 55, to: 50, t, duration: 0.16, volume: 0.3 })
      tone(ctx, soft, { wave: square, pitch: 49, to: 40, t: t + 0.17, duration: 0.32, volume: 0.3, sustain: 0.3 })
      noise(ctx, filter(ctx, out, 'bandpass', 2500), t, 0.25, 0.22) // bufido
      return 0.6
    }
    case 'hint':
      tone(ctx, out, { wave: null, pitch: 76, t, duration: 0.09, volume: 0.3 })
      tone(ctx, out, { wave: null, pitch: 83, t: t + 0.1, duration: 0.25, volume: 0.3, sustain: 0.1 })
      return 0.4
    case 'tick':
      tone(ctx, out, { wave: square, pitch: 88, t, duration: 0.03, volume: 0.12, sustain: 0.3 })
      return 0.05
    case 'win': {
      // Una nota por gato, al compás de la ola (90 ms), y un acorde final
      const soft = filter(ctx, out, 'lowpass', 4500)
      for (let k = 0; k < count; k++)
        tone(ctx, soft, { wave: thin, pitch: 67 + step(k), t: t + k * 0.09, duration: 0.08, volume: 0.22 })
      const end = t + count * 0.09 + 0.05
      for (const pitch of [72, 76, 79, 84])
        tone(ctx, soft, { wave: thin, pitch, t: end, duration: 0.55, volume: 0.12, sustain: 0.05 })
      return count * 0.09 + 0.7
    }
    case 'lost': {
      const soft = filter(ctx, out, 'lowpass', 2500)
      ;[67, 66, 65, 64].forEach((pitch, k) =>
        tone(ctx, soft, { wave: thin, pitch, to: k === 3 ? 59 : undefined, t: t + k * 0.2, duration: k === 3 ? 0.6 : 0.16, volume: 0.26, sustain: k === 3 ? 0.1 : 0.6 }),
      )
      return 1.3
    }
  }
}

const RATE = 32000
/** Lo que puede alargarse un tramo más allá de su final, en segundos. */
const TAIL = 1

/** Las notas que empiezan entre from y to, tocadas desde el instante 0. */
async function renderPart(notes: SongNote[], from: number, to: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil((to - from + TAIL) * RATE), RATE)
  const { thin, square } = kitOf(ctx)
  const lead = filter(ctx, ctx.destination, 'lowpass', 3200)
  const bass = filter(ctx, ctx.destination, 'lowpass', 1100)
  const chord = filter(ctx, ctx.destination, 'lowpass', 1800)
  const brush = filter(ctx, ctx.destination, 'highpass', 5000)
  for (const { voice, pitch, time, duration } of notes) {
    if (time < from || time >= to) continue
    const t = time - from
    if (voice === 'lead') {
      const osc = tone(ctx, lead, { wave: thin, pitch, t, duration, volume: 0.2, sustain: 0.55 })
      if (duration > 0.45) {
        // vibrato solo en las notas largas
        const lfo = ctx.createOscillator()
        const depth = ctx.createGain()
        lfo.frequency.value = 5.5
        depth.gain.value = 14 // centésimas de semitono
        lfo.connect(depth).connect(osc.detune)
        lfo.start(t + 0.2)
        lfo.stop(t + duration)
      }
    } else if (voice === 'bass') tone(ctx, bass, { wave: square, pitch, t, duration, volume: 0.2, sustain: 0.4 })
    else if (voice === 'chord') tone(ctx, chord, { wave: null, pitch, t, duration, volume: 0.1, sustain: 0.4 })
    else noise(ctx, brush, t, duration > 0.2 ? 0.08 : 0.05, 0.06)
  }
  return (await ctx.startRendering()).getChannelData(0)
}

/**
 * La canción entera en un buffer que se repite sin corte. Se prepara por tramos
 * que luego se suman: con todas las notas en un solo contexto tarda ocho veces más.
 */
export async function renderSong(): Promise<AudioBuffer> {
  const parts = 8
  const notes = songNotes()
  const length = Math.round(SONG_SECONDS * RATE)
  const loop = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 1 })
  const data = loop.getChannelData(0)
  // Los tramos empiezan en una muestra exacta para que no se desplacen al sumarlos
  const starts = Array.from({ length: parts + 1 }, (_, k) => Math.round((length * k) / parts))
  await Promise.all(
    Array.from({ length: parts }, async (_, k) => {
      const part = await renderPart(notes, starts[k] / RATE, k === parts - 1 ? SONG_SECONDS + 1 : starts[k + 1] / RATE)
      // Lo que se alarga más allá del final de la canción suena sobre el principio
      for (let i = 0; i < part.length; i++) data[(starts[k] + i) % length] += part[i]
    }),
  )
  return loop
}
