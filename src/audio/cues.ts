/** Qué suena al pasar de un estado de la partida al siguiente. */
import type { GameState } from '../core/game'
import { CAT, X, type Mark } from '../core/types'
import type { Sfx } from './synth'

/** Segundos finales en los que se oye el reloj. */
const COUNTDOWN = 10

const count = (marks: readonly Mark[], mark: Mark) => marks.reduce<number>((sum, m) => sum + (m === mark ? 1 : 0), 0)

export function cueFor(before: GameState, after: GameState): { sfx: Sfx; cats: number } | null {
  // Una partida terminada solo cambia al reintentar
  if (before === after || (before.status !== 'playing' && before.status !== 'mistake')) return null
  const cats = count(after.marks, CAT)
  const cue = (sfx: Sfx) => ({ sfx, cats })
  if (after.status !== before.status) {
    if (after.status === 'won') return cue('win')
    if (after.status === 'mistake') return cue('wrong')
    if (after.status === 'lost' || after.status === 'timeup') return cue('lost')
  }
  if (cats > count(before.marks, CAT)) return cue('cat')
  if (after.hint && after.hint !== before.hint) return cue('hint')
  if (after.marks !== before.marks) return cue(count(after.marks, X) > count(before.marks, X) ? 'mark' : 'erase')
  const left = Math.ceil(after.timeLimit - after.elapsed)
  if (left <= COUNTDOWN && left < Math.ceil(before.timeLimit - before.elapsed)) return cue('tick')
  return null
}
