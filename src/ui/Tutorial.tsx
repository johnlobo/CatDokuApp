import { useState } from 'react'
import duelo from '../assets/duelo.webp'
import sentado from '../assets/sentado.webp'
import { sfx } from '../audio/player'
import { newGame, type GameState } from '../core/game'
import { RULED } from '../core/hint'
import { GRID, LESSONS, lit, marksOf, N, startLesson, tap, textOf, understood } from '../core/tutorial'
import { Board } from './Board'
import { Cat, XMark } from './Cat'
import { Art, Button, RayTitle } from './common'
import { Shell } from './Shell'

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
    <Shell wide>
      <div className="flex h-[84px] shrink-0 items-center gap-2 px-1">
        <div className="shrink-0 grow">
          <h1 className="text-[26px] font-extrabold leading-tight">Tutorial</h1>
          <span className="mt-1 inline-block rounded-full bg-sun px-4 py-0.5 font-bold text-ink" aria-label={`Regla ${state.lesson + 1} de ${LESSONS.length}`}>
            {state.lesson + 1} de {LESSONS.length}
          </span>
        </div>
        <img src={sentado} alt="" draggable={false} className="pointer-events-none h-[78px] min-w-0 shrink object-contain" />
        <Button variant="ghost" className="shrink-0 !px-4 !py-2 !text-base" onClick={onExit}>
          Saltar
        </Button>
      </div>

      <h2 className="whitespace-nowrap text-center text-[min(1.5rem,6vw)] font-extrabold">{lesson.rule}</h2>
      <p aria-live="polite" className="mt-1 flex min-h-[66px] items-center justify-center text-center font-medium leading-snug">
        {textOf(state)}
      </p>

      <div className="board-area my-1">
        <div className="board-fit">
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
      </div>

      <div className="flex min-h-[68px] flex-col justify-end">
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
    </Shell>
  )
}

function Summary({ playLabel, onPlay, onDaily, onExit }: Props) {
  return (
    <Shell>
      <div className="min-h-0 flex-1 overflow-y-auto pt-3">
        <RayTitle>¡Ya sabes jugar!</RayTitle>
        <Art src={duelo} className="my-2 max-h-[20dvh]" />
        <ol className="space-y-2 rounded-2xl bg-panel p-3">
          {LESSONS.map((l, k) => (
            <li key={l.rule} className="flex items-center gap-3 whitespace-nowrap text-[min(1rem,4.4vw)] font-bold">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sun text-ink">{k + 1}</span>
              {l.rule}
            </li>
          ))}
        </ol>
        <h2 className="mb-2 mt-4 font-bold">En la partida</h2>
        <div className="space-y-2 font-medium leading-snug">
          <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
            <Cat className="h-10 w-12 shrink-0" />
            <p>
              <b>Toca dos veces</b> o <b>mantén pulsado</b> para poner un gato.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
            <XMark color="#fef1de" className="h-10 w-12 shrink-0" />
            <p>
              <b>Toca</b> o <b>desliza</b> para tachar las casillas donde no puede haber gato.
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3 pt-3">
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
            Inicio
          </Button>
        </div>
      </div>
    </Shell>
  )
}
