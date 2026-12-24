/** Lo que se recuerda del multijugador: apodo, últimos ajustes y la partida abierta. */
import { BOT_LEVELS, MODES, RULES, WINS, type Options } from './catdoku'
import type { Seat } from './connection'

const KEY = 'catdoku.multi'
/** Más allá el servidor ya ha soltado el sitio. */
const SEAT_MS = 5 * 60_000

interface Saved {
  nick: string
  options: Options
  /** Contra bots: cuántos y de qué nivel. */
  bots: { count: number; level: number }
  seat: (Seat & { at: number }) | null
}

const FRESH: Saved = { nick: '', options: { mode: 'race', n: 7, wins: 2 }, bots: { count: 1, level: 1 }, seat: null }

export function parseSaved(raw: string | null): Saved {
  try {
    const data = JSON.parse(raw ?? 'null') as Partial<Saved> | null
    const o = data?.options
    const valid = !!o && MODES.includes(o.mode) && RULES[o.mode].sizes.includes(o.n) && WINS.some((w) => w === o.wins)
    const b = data?.bots
    const whole = (v: unknown, min: number, max: number) => Number.isInteger(v) && Number(v) >= min && Number(v) <= max
    return {
      nick: typeof data?.nick === 'string' ? data.nick : '',
      options: valid ? o : FRESH.options,
      bots: b && whole(b.count, 1, 7) && whole(b.level, 0, BOT_LEVELS - 1) ? { count: b.count, level: b.level } : FRESH.bots,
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
