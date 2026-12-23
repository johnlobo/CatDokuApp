import { useState } from 'react'
import { sfx } from '../audio/player'
import { newGame, type GameState } from '../core/game'
import { RULED } from '../core/hint'
import { GRID, LESSONS, lit, marksOf, N, startLesson, tap, textOf, understood } from '../core/tutorial'
import { Board } from './Board'
import { Cat, XMark } from './Cat'
import { Button } from './common'

interface Props {
  /** Botón principal del final. */
  playLabel: string
  onPlay: () => void
  /** Sin él, no hay reto que ofrecer. */
  onDaily?: () => void
  /** Saltar, o volver al terminar. */
  onExit: () => void
}

/** El tablero de la partida, sin reloj ni vidas. */
const REGIONS = Array.from({ length: N }, (_, r) => GRID.slice(r * N, (r + 1) * N))
const BASE = newGame({ level: 0, n: N, regions: REGIONS, solution: [] }, 0, { lives: 0, hintCostSeconds: 0 })

const SCREEN =
  'mx-auto flex h-full max-w-md flex-col overflow-y-auto px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]'

/** Las tres reglas de los gatos, tocando el tablero. */
export function Tutorial({ playLabel, onPlay, onDaily, onExit }: Props) {
  const [state, setState] = useState(() => startLesson(0))
  const [finished, setFinished] = useState(false)

  const blink = lit(state)
  const game: GameState = { ...BASE, marks: marksOf(state), hint: blink.length ? { kind: RULED, target: null, blink } : null }

  const touch = (cell: number) => {
    const next = tap(state, cell)
    if (next === state) return
    setState(next)
    if (next.clash) sfx('wrong')
    else sfx('cat', 2)
  }

  if (finished) return <Summary playLabel={playLabel} onPlay={onPlay} onDaily={onDaily} onExit={onExit} />

  const lesson = LESSONS[state.lesson]
  const last = state.lesson === LESSONS.length - 1
  return (
    <div className={SCREEN}>
      <div className="flex items-center justify-between">
        <div className="flex gap-2" role="img" aria-label={`Regla ${state.lesson + 1} de ${LESSONS.length}`}>
          {LESSONS.map((l, k) => (
            <span key={l.rule} className={`h-2 w-8 rounded-full ${k <= state.lesson ? 'bg-cpc-yellow' : 'bg-white/20'}`} />
          ))}
        </div>
        <button type="button" onClick={onExit} className="px-2 py-2 font-semibold text-white/70">
          Saltar
        </button>
      </div>

      <h1 className="mt-1 whitespace-nowrap text-center text-[min(1.25rem,5.4vw)] font-black text-cpc-yellow">{lesson.rule}</h1>
      <div className="my-3 flex h-[104px] shrink-0 items-center gap-3 rounded-2xl bg-panel px-3">
        <Cat className="h-12 w-12 shrink-0" closed={state.clash !== null} />
        <p aria-live="polite" className="leading-snug text-white/90">
          {textOf(state)}
        </p>
      </div>

      <div className="mx-auto w-full max-w-[calc(100dvh-320px)] p-1">
        <Board
          key={state.lesson}
          game={game}
          onTap={touch}
          onCat={touch}
          onPaint={() => {}}
          wave={state.placed !== null}
          clash={state.clash ? [lesson.cat, state.clash.cell] : undefined}
        />
      </div>

      <div className="mt-auto flex min-h-[76px] flex-col justify-end pt-3">
        {state.clash && (
          <Button
            variant="primary"
            onClick={() => {
              setState(understood(state))
              sfx('mark')
            }}
          >
            Entendido
          </Button>
        )}
        {state.placed !== null && (
          <Button variant="primary" onClick={() => (last ? setFinished(true) : setState(startLesson(state.lesson + 1)))}>
            {last ? 'Terminar' : 'Siguiente regla'}
          </Button>
        )}
      </div>
    </div>
  )
}

function Summary({ playLabel, onPlay, onDaily, onExit }: Props) {
  return (
    <div className={SCREEN}>
      <h1 className="mb-3 text-center text-2xl font-black text-cpc-yellow">¡Ya sabes jugar!</h1>
      <ol className="space-y-2 rounded-2xl bg-panel p-3">
        {LESSONS.map((l, k) => (
          <li key={l.rule} className="flex items-center gap-3 whitespace-nowrap text-[min(1rem,4.4vw)] font-bold">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cpc-yellow text-ink">{k + 1}</span>
            {l.rule}
          </li>
        ))}
      </ol>
      <h2 className="mb-2 mt-4 font-bold text-white/80">En la partida</h2>
      <div className="space-y-2 text-[15px] leading-snug text-white/85">
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85">
            <Cat className="h-9 w-9" />
          </span>
          <p>
            <b>Toca dos veces</b> o <b>mantén pulsado</b> para poner un gato.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <XMark color="#fff" className="h-10 w-10 shrink-0" />
          <p>
            <b>Toca</b> o <b>desliza</b> para tachar las casillas donde no puede haber gato.
          </p>
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-3 pt-5">
        <Button variant="primary" onClick={onPlay}>
          {playLabel}
        </Button>
        <div className="flex gap-3">
          {onDaily && (
            <Button className="flex-1 !px-2" onClick={onDaily}>
              Reto diario
            </Button>
          )}
          <Button variant="ghost" className="flex-1 !px-2" onClick={onExit}>
            Menú
          </Button>
        </div>
      </div>
    </div>
  )
}
