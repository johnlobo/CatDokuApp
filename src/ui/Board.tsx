import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../core/game'
import { CAT, X } from '../core/types'
import { Cat, XMark } from './Cat'
import { inkOn, REGION_COLORS } from './palette'

interface Props {
  game: GameState
  /** Un toque: poner o quitar una X. */
  onTap: (i: number) => void
  /** Dos toques o mantener pulsado: poner un gato. */
  onCat: (i: number) => void
  /** Ola de gatos al ganar. */
  wave: boolean
}

const LONG_PRESS_MS = 380
const DOUBLE_TAP_MS = 320

export function Board({ game, onTap, onCat, wave }: Props) {
  const { n, grid, marks } = game
  const blink = new Set(game.hint?.blink ?? [])
  const press = useRef<{ cell: number; timer: number; fired: boolean } | null>(null)
  const lastTap = useRef<{ cell: number; time: number } | null>(null)
  const [sleepy, setSleepy] = useState<number | null>(null)
  const [popped, setPopped] = useState<number | null>(null)
  const prevMarks = useRef(marks)

  // Gato que acaba de aparecer: pequeño salto de entrada
  useEffect(() => {
    const before = prevMarks.current
    prevMarks.current = marks
    const added = marks.findIndex((m, i) => m === CAT && before[i] !== CAT)
    if (added >= 0) setPopped(added)
  }, [marks])

  // Cada 2 a 4,5 s un gato colocado, al azar, cierra los ojos un momento
  useEffect(() => {
    if (game.status !== 'playing') return
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        const cats = prevMarks.current.flatMap((m, i) => (m === CAT ? [i] : []))
        if (cats.length) {
          setSleepy(cats[Math.floor(Math.random() * cats.length)])
          window.setTimeout(() => setSleepy(null), 220)
        }
        schedule()
      }, 2000 + Math.random() * 2500)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [game.status])

  const down = (i: number) => {
    if (press.current) window.clearTimeout(press.current.timer)
    const entry = { cell: i, fired: false, timer: 0 }
    entry.timer = window.setTimeout(() => {
      entry.fired = true
      lastTap.current = null
      navigator.vibrate?.(15)
      onCat(i)
    }, LONG_PRESS_MS)
    press.current = entry
  }

  const up = (i: number) => {
    const entry = press.current
    press.current = null
    if (!entry || entry.cell !== i) return
    window.clearTimeout(entry.timer)
    if (entry.fired) return
    const now = performance.now()
    const last = lastTap.current
    if (last && last.cell === i && now - last.time < DOUBLE_TAP_MS) {
      lastTap.current = null
      onCat(i)
    } else {
      lastTap.current = { cell: i, time: now }
      onTap(i)
    }
  }

  const cancel = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }

  const catOrder = marks.flatMap((m, i) => (m === CAT ? [i] : []))
  const edge = '2.5px solid #12101c'
  const inner = '1px solid rgba(18, 16, 28, 0.22)'

  return (
    <div
      className="grid aspect-square w-full overflow-hidden rounded-xl bg-ink ring-4 ring-cpc-orange/80"
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, touchAction: 'manipulation' }}
      onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {marks.map((mark, i) => {
        const r = Math.floor(i / n)
        const c = i % n
        const region = grid[i]
        const color = REGION_COLORS[region % REGION_COLORS.length]
        const ink = inkOn(color)
        const border = (rr: number, cc: number) =>
          rr < 0 || rr >= n || cc < 0 || cc >= n ? 'none' : grid[rr * n + cc] !== region ? edge : inner
        const waveIndex = catOrder.indexOf(i)
        return (
          <button
            key={i}
            type="button"
            aria-label={`Fila ${r + 1}, columna ${c + 1}${mark === CAT ? ', gato' : mark === X ? ', X' : ''}`}
            className={`relative flex items-center justify-center p-0 outline-none ${blink.has(i) ? 'hint-blink' : ''} ${game.focus === i ? 'cell-focus' : ''} ${game.wrong === i && game.status !== 'playing' ? 'shake' : ''}`}
            style={{
              background: color,
              borderTop: border(r - 1, c),
              borderBottom: border(r + 1, c),
              borderLeft: border(r, c - 1),
              borderRight: border(r, c + 1),
            }}
            onPointerDown={(e) => {
              e.currentTarget.releasePointerCapture?.(e.pointerId)
              down(i)
            }}
            onPointerUp={() => up(i)}
            onPointerCancel={cancel}
          >
            {mark === CAT && (
              <span
                className={`flex h-[86%] w-[86%] items-center justify-center rounded-full bg-white/85 shadow-sm ${popped === i ? 'cat-pop' : ''} ${wave ? 'cat-jump' : ''}`}
                style={wave ? { animationDelay: `${waveIndex * 90}ms` } : undefined}
              >
                <Cat className="h-[92%] w-[92%]" closed={sleepy === i} />
              </span>
            )}
            {mark === X && <XMark color={game.wrong === i ? '#ff2020' : ink} className="h-[62%] w-[62%]" />}
          </button>
        )
      })}
    </div>
  )
}
