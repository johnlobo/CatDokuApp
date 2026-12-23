import type { Mode, Options } from '../net/catdoku'

export const MODE_TEXT: Record<Mode, { name: string; text: string }> = {
  race: { name: 'Carrera', text: 'Cada uno en su tablero. Gana quien antes lo complete.' },
  conquest: { name: 'Conquista', text: 'Un tablero para todos. Cada gato es de quien lo encuentra primero.' },
}

export const describe = (o: Options) =>
  `${MODE_TEXT[o.mode].name} · ${o.n}×${o.n} · ${o.wins === 1 ? '1 ronda' : `gana quien llegue a ${o.wins} rondas`}`
