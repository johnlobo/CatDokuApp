/**
 * Los efectos de la partida, adaptados al AY: una voz de onda cuadrada y ruido,
 * a 50 pasos por segundo. Son los de src/audio/synth.ts, simplificados.
 *
 * El orden es el número de efecto en el CPC. Los cuatro primeros coinciden con los
 * SFX_* del CatDoku de Amstrad: gato, marca, error y victoria.
 */

export interface Segment {
  /** Comienzo y duración, en pasos de 1/50 s. */
  at: number
  length: number
  /** Nota MIDI al empezar y al acabar; sin ella solo hay ruido. */
  pitch?: [number, number]
  /** Volumen del AY (0 a 15) al empezar y al acabar. */
  volume: [number, number]
  /** Periodo del ruido del AY (1 a 31, de más agudo a más grave). */
  noise?: number
}

export interface Effect {
  name: string
  segments: Segment[]
}

const note = (at: number, length: number, from: number, volume: [number, number], to = from): Segment => ({
  at,
  length,
  pitch: [from, to],
  volume,
})

export const EFFECTS: Effect[] = [
  { name: 'gato', segments: [note(0, 5, 72, [11, 15], 76), note(5, 11, 76, [15, 3], 70)] },
  { name: 'marca', segments: [{ ...note(0, 1, 84, [12, 12]), noise: 1 }, note(1, 2, 81, [9, 5], 79)] },
  {
    name: 'error',
    segments: [
      { ...note(0, 8, 55, [14, 12], 50), noise: 5 },
      note(8, 16, 49, [14, 4], 40),
    ],
  },
  {
    name: 'victoria',
    segments: [
      ...[67, 69, 71, 74, 76, 79, 81, 83].map((pitch, k) => note(Math.round(k * 4.5), 4, pitch, [14, 11])),
      // Acorde final: Do, Mi, Sol y Do, uno por paso
      ...Array.from({ length: 28 }, (_, k) => {
        const v = Math.round(15 - k / 2)
        return note(36 + k, 1, [72, 76, 79, 84][k % 4], [v, v])
      }),
    ],
  },
  { name: 'borrar', segments: [note(0, 3, 72, [12, 5], 65)] },
  { name: 'pista', segments: [note(0, 5, 76, [13, 9]), note(5, 13, 83, [13, 2])] },
  { name: 'reloj', segments: [note(0, 2, 88, [15, 12])] },
  {
    name: 'derrota',
    segments: [note(0, 8, 67, [13, 9]), note(10, 8, 66, [13, 9]), note(20, 8, 65, [13, 9]), note(30, 30, 64, [13, 2], 59)],
  },
]
