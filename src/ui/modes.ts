import { RULES, type Mode, type Options } from '../net/catdoku'

export const MODE_TEXT: Record<Mode, { name: string; text: string }> = {
  race: { name: 'Carrera', text: 'Cada uno en su tablero. Gana quien antes lo complete.' },
  conquest: { name: 'Conquista', text: 'Un tablero para todos. Cada gato es de quien lo encuentra primero.' },
  coop: { name: 'Cooperativo', text: 'Un tablero grande entre todos. Las X las veis todos, y las vidas son del grupo.' },
  teams: { name: 'Equipos', text: 'Conquista de dos contra dos: se suman los gatos de cada equipo.' },
  marathon: { name: 'Maratón', text: 'Tableros seguidos contra el reloj. Gana quien complete más. Si te atascas, puedes saltarte uno.' },
  knockout: { name: 'Eliminación', text: 'En cada ronda cae el último en completar su tablero, hasta que queda uno.' },
}

/** Los bots, por su nivel. */
export const BOTS = [
  { name: 'Gatito', text: 'Va despacio y se equivoca a menudo.' },
  { name: 'Casero', text: 'Juega con calma y falla de vez en cuando.' },
  { name: 'Callejero', text: 'Rápido, y casi nunca falla.' },
  { name: 'Montés', text: 'Muy rápido. Hay que correr para ganarle.' },
]

/** Los equipos, por su número. */
export const TEAMS = [
  { name: 'Sol', color: '#fed63b' },
  { name: 'Luna', color: '#9cc6ff' },
]

export function describe({ mode, n, wins }: Options): string {
  const base = `${MODE_TEXT[mode].name} · ${n}×${n}`
  if (!RULES[mode].rounds) return base
  return `${base} · ${wins === 1 ? '1 ronda' : `gana quien llegue a ${wins} rondas`}`
}

/** «2 a 8», o «4» si tienen que ser justo esos. */
export function playersText(mode: Mode): string {
  const { min, max } = RULES[mode]
  return min === max ? String(min) : `${min} a ${max}`
}

/** Los mismos ajustes en otro modo: con un tamaño que ese modo tenga. */
export function withMode(options: Options, mode: Mode): Options {
  const { sizes } = RULES[mode]
  const n = sizes.includes(options.n) ? options.n : options.n < sizes[0] ? sizes[0] : sizes.at(-1)!
  return { ...options, mode, n }
}
