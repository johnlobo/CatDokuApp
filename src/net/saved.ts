/** Lo que se recuerda del multijugador: apodo, últimos ajustes y la partida abierta. */
import { MODES, ROUNDS, SIZES, type Options } from './catdoku'
import type { Seat } from './connection'

const KEY = 'catdoku.multi'
/** Más allá el servidor ya ha soltado el sitio. */
const SEAT_MS = 5 * 60_000

interface Saved {
  nick: string
  options: Options
  seat: (Seat & { at: number }) | null
}

const FRESH: Saved = { nick: '', options: { mode: 'race', n: 7, rounds: 3 }, seat: null }

export function parseSaved(raw: string | null): Saved {
  try {
    const data = JSON.parse(raw ?? 'null') as Partial<Saved> | null
    const o = data?.options
    const valid = !!o && MODES.includes(o.mode) && SIZES.some((n) => n === o.n) && ROUNDS.some((r) => r === o.rounds)
    return {
      nick: typeof data?.nick === 'string' ? data.nick : '',
      options: valid ? o : FRESH.options,
      seat: typeof data?.seat?.token === 'string' && typeof data.seat.code === 'string' ? data.seat : null,
    }
  } catch {
    return FRESH
  }
}

export function loadSaved(): Saved {
  try {
    return parseSaved(localStorage.getItem(KEY))
  } catch {
    return FRESH
  }
}

export function save(change: Partial<Saved>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadSaved(), ...change }))
  } catch {
    // sin permiso para guardar: solo no se recuerda
  }
}

/** La partida que se quedó abierta hace un momento, si la hay. */
export function openSeat(now = Date.now()): Seat | null {
  const { seat } = loadSaved()
  return seat && now - seat.at < SEAT_MS ? { code: seat.code, token: seat.token } : null
}
