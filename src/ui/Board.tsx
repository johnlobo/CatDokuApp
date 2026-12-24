import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../core/game'
import { CAT, EMPTY, X } from '../core/types'
import type React from 'react'
import { Cat, XMark } from './Cat'
import { FUR, INK, REGION_COLORS } from './palette'

interface Props {
  game: GameState
  /** Un toque: poner o quitar una X. */
  onTap: (i: number) => void
  /** Dos toques o mantener pulsado: poner un gato. */
  onCat: (i: number) => void
  /** Deslizar el dedo: poner (on) o quitar las X de esas casillas. */
  onPaint: (cells: number[], on: boolean, stroke: number) => void
  /** Ola de gatos al ganar. */
  wave: boolean
  /** Multijugador: el color de cada gato, y si es de un rival. */
  owners?: ReadonlyMap<number, { fur: string; rival: boolean }>
  /** Gatos que no encontró nadie, al acabar la ronda. */
  missed?: readonly number[]
  /** Multijugador: castigo por fallar. Todo gris, salvo la casilla del fallo. */
  locked?: boolean
  /** Tutorial: gatos que no pueden estar juntos, en rojo. */
  clash?: number[]
}

const LONG_PRESS_MS = 380
const DOUBLE_TAP_MS = 320
const LOCKED_COLOR = '#8a7a88'

interface Press {
  cell: number
  timer: number
  /** El toque largo ya ha puesto un gato. */
  fired: boolean
  /** Último punto visto del dedo. */
  x: number
  y: number
  /** Arrastre en curso: si pone o quita X, y las casillas ya tocadas. */
  drag: { on: boolean; visited: Set<number>; stroke: number } | null
}

export function Board({ game, onTap, onCat, onPaint, wave, clash, owners, missed, locked = false }: Props) {
  const { n, grid, marks } = game
  const blink = new Set(game.hint?.blink ?? [])
  const press = useRef<Press | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const marksRef = useRef(marks)
  marksRef.current = marks
  const strokes = useRef(0)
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

  /** La casilla bajo un punto de la pantalla, o null. */
  const cellAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]')
    return el && boardRef.current?.contains(el) ? Number(el.dataset.cell) : null
  }

  const down = (e: React.PointerEvent) => {
    const i = cellAt(e.clientX, e.clientY)
    if (i === null) return
    if (press.current) window.clearTimeout(press.current.timer)
    const entry: Press = { cell: i, fired: false, timer: 0, x: e.clientX, y: e.clientY, drag: null }
    entry.timer = window.setTimeout(() => {
      if (entry.drag) return
      entry.fired = true
      lastTap.current = null
      navigator.vibrate?.(15)
      onCat(i)
    }, LONG_PRESS_MS)
    press.current = entry
  }

  const move = (e: React.PointerEvent) => {
    const entry = press.current
    if (!entry || entry.fired) return
    // Puntos intermedios: un dedo rápido no se salta casillas
    const size = (boardRef.current?.clientWidth ?? 300) / n
    const dist = Math.hypot(e.clientX - entry.x, e.clientY - entry.y)
    const steps = Math.max(1, Math.ceil(dist / (size / 3)))
    const cells: number[] = []
    for (let k = 1; k <= steps; k++) {
      const j = cellAt(entry.x + ((e.clientX - entry.x) * k) / steps, entry.y + ((e.clientY - entry.y) * k) / steps)
      if (j !== null && (entry.drag ? !entry.drag.visited.has(j) : j !== entry.cell) && !cells.includes(j)) cells.push(j)
    }
    entry.x = e.clientX
    entry.y = e.clientY
    if (!cells.length) return
    if (!entry.drag) {
      // empieza el arrastre: la primera casilla decide si se ponen o se quitan X
      window.clearTimeout(entry.timer)
      lastTap.current = null
      entry.drag = { on: marksRef.current[entry.cell] !== X, visited: new Set([entry.cell]), stroke: ++strokes.current }
      cells.unshift(entry.cell)
    }
    for (const j of cells) entry.drag.visited.add(j)
    onPaint(cells, entry.drag.on, entry.drag.stroke)
  }

  const up = () => {
    const entry = press.current
    press.current = null
    if (!entry) return
    window.clearTimeout(entry.timer)
    if (entry.fired || entry.drag) return
    const i = entry.cell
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
  const edge = `2.5px solid ${INK}`
  const inner = '1px solid rgba(59, 9, 55, 0.3)'

  return (
    <div
      className="grid aspect-square w-full overflow-hidden rounded-2xl border-[3px] border-ink bg-ink ring-[3px] ring-line"
      ref={boardRef}
      style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {marks.map((real, i) => {
        // Con el castigo no se ve nada, para que no sirva para pensar
        const mark = !locked ? real : game.wrong === i ? X : EMPTY
        const r = Math.floor(i / n)
        const c = i % n
        const region = grid[i]
        const color = locked ? LOCKED_COLOR : REGION_COLORS[region % REGION_COLORS.length]
        const border = (rr: number, cc: number) =>
          rr < 0 || rr >= n || cc < 0 || cc >= n ? 'none' : !locked && grid[rr * n + cc] !== region ? edge : inner
        const waveIndex = catOrder.indexOf(i)
        const owner = owners?.get(i)
        return (
          <button
            key={i}
            type="button"
            aria-label={`Fila ${r + 1}, columna ${c + 1}${mark === CAT ? (owner?.rival ? ', gato de un rival' : ', gato') : mark === X ? ', X' : ''}`}
            className={`relative flex items-center justify-center p-0 outline-none ${blink.has(i) ? 'hint-blink' : ''} ${game.focus === i ? 'cell-focus' : ''} ${game.wrong === i && (locked || game.status !== 'playing') ? 'shake' : ''}`}
            style={{
              background: color,
              borderTop: border(r - 1, c),
              borderBottom: border(r + 1, c),
              borderLeft: border(r, c - 1),
              borderRight: border(r, c + 1),
            }}
            data-cell={i}
          >
            {mark === CAT && (
              <span
                className={`flex h-[90%] w-[90%] items-center justify-center rounded-[28%] ${clash?.includes(i) ? 'shake bg-[#e0303c] ring-2 ring-white' : owner?.rival ? 'bg-ink/75' : ''} ${popped === i ? 'cat-pop' : ''} ${wave ? 'cat-jump' : ''}`}
                style={{
                  animationDelay: wave ? `${waveIndex * 90}ms` : undefined,
                  boxShadow: owner?.rival ? `inset 0 0 0 2.5px ${owner.fur}` : undefined,
                }}
              >
                <Cat
                  className={owner?.rival || clash?.includes(i) ? 'h-[78%] w-[78%]' : 'h-full w-full'}
                  closed={sleepy === i}
                  fur={owner?.rival ? '#b9b0b8' : (owner?.fur ?? (region % 2 ? FUR.grey : FUR.orange))}
                />
              </span>
            )}
            {mark !== CAT && missed?.includes(i) && <Cat className="h-[78%] w-[78%] opacity-60" fur="#fff6e8" closed />}
            {mark === X && !missed?.includes(i) && <XMark color={game.wrong === i ? '#e0182a' : INK} className="h-[62%] w-[62%]" />}
          </button>
        )
      })}
    </div>
  )
}
