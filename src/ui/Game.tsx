import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cueFor } from '../audio/cues'
import { sfx, useMusic } from '../audio/player'
import {
  acknowledge,
  canUndo,
  dismissHint,
  newGame,
  placeCat,
  requestHint,
  setX,
  starsFor,
  tick,
  toggleX,
  undo,
  type GameState,
  type Rules,
} from '../core/game'
import { hintText, ONE, TRIAL } from '../core/hint'
import type { Level } from '../core/types'
import type { Resume } from '../storage'
import { Board } from './Board'
import { Button, Dialog, formatTime } from './common'

export interface Result {
  time: number
  stars: 1 | 2 | 3
  hintsUsed: number
}

interface Props {
  level: Level
  title: string
  subtitle: string
  timeLimit: number
  rules: Rules
  autoMark: boolean
  /** Partida a medias; solo vale si es de este mismo nivel. */
  resume: Resume | undefined
  onResume: (resume: Resume) => void
  onWin: (result: Result) => void
  /** Partida perdida, por fallos o por tiempo. */
  onLost: () => void
  onBack: () => void
  backLabel: string
  /** Aviso al perder, antes de "Reintentar". */
  lostNote?: string
  /** Ventana que se abre al ganar, tras la ola de gatos. */
  renderWin: (result: Result, retry: () => void) => ReactNode
}

function start(level: Level, timeLimit: number, rules: Rules, resume: Resume | undefined): GameState {
  const game = newGame(level, timeLimit, rules)
  if (!resume || resume.level !== level.level || resume.marks.length !== game.marks.length) return game
  return { ...game, marks: resume.marks, elapsed: resume.elapsed, lives: resume.lives, hintsUsed: resume.hintsUsed }
}

/** Una partida, sea de un nivel o del reto diario. Quien la usa decide qué se guarda. */
export function Game(props: Props) {
  const { level, title, subtitle, timeLimit, rules, autoMark, onBack, backLabel, lostNote, renderWin } = props
  const [game, setGame] = useState(() => start(level, timeLimit, rules, props.resume))
  const [wave, setWave] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  /** Ya se ha avisado del final de esta partida. */
  const ended = useRef(false)
  const latest = useRef(props)
  latest.current = props

  // Un efecto por cada cambio de la partida
  const heard = useRef(game)
  useEffect(() => {
    const cue = cueFor(heard.current, game)
    heard.current = game
    if (cue) sfx(cue.sfx, cue.cats)
  }, [game])

  // Con la partida parada suena la música; mientras se juega, solo los efectos
  useMusic(game.status === 'won' ? result !== null : game.status !== 'playing')

  // Reloj: avanza mientras se juega y la app está a la vista
  useEffect(() => {
    if (game.status !== 'playing') return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      if (document.visibilityState === 'visible') setGame((g) => tick(g, dt))
    }, 250)
    return () => window.clearInterval(id)
  }, [game.status])

  // Avisar de la partida a medias, o del resultado al terminar
  useEffect(() => {
    if (game.status === 'playing' || game.status === 'mistake') {
      latest.current.onResume({
        level: game.level,
        marks: game.marks,
        elapsed: Math.floor(game.elapsed),
        lives: game.lives,
        hintsUsed: game.hintsUsed,
      })
      return
    }
    if (ended.current) return
    ended.current = true
    if (game.status === 'won') {
      const won = {
        time: Math.floor(game.elapsed),
        stars: starsFor(game, latest.current.rules),
        hintsUsed: game.hintsUsed,
      }
      latest.current.onWin(won)
      setWave(true)
      window.setTimeout(() => setResult(won), game.n * 90 + 600)
    } else latest.current.onLost()
  }, [game])

  const retry = () => {
    ended.current = false
    setWave(false)
    setResult(null)
    setGame(newGame(level, timeLimit, rules))
  }

  const hint = game.hint
  const nextCost = (game.hintsUsed + 1) * rules.hintCostSeconds
  const remaining = Math.max(0, timeLimit - game.elapsed)
  const low = remaining < 60

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(10px,env(safe-area-inset-top))]">
      <header className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-panel text-2xl text-white/80 active:bg-panel-2"
        >
          ‹
        </button>
        <div className="min-w-0 flex-1">
          <div className="whitespace-nowrap text-lg font-extrabold leading-tight">{title}</div>
          <div className="truncate text-sm text-white/60">
            {subtitle}
          </div>
        </div>
        <div className="rounded-xl bg-panel px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">Vidas</div>
          <div className="text-lg font-extrabold leading-tight text-[#ff6b8b]">{game.lives > 0 ? '♥'.repeat(game.lives) : '–'}</div>
        </div>
        <div className="min-w-[78px] rounded-xl bg-panel px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">Tiempo</div>
          <div className={`text-lg font-extrabold tabular-nums leading-tight ${low ? 'text-[#ff5a5f]' : 'text-cpc-yellow'}`}>
            {formatTime(game.elapsed)}
          </div>
        </div>
      </header>

      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-panel">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${low ? 'bg-[#ff5a5f]' : 'bg-cpc-orange'}`}
          style={{ width: `${(remaining / timeLimit) * 100}%` }}
        />
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-[min(100%,calc(100dvh-270px))]">
          <Board
            game={game}
            wave={wave}
            onTap={(i) => setGame((g) => toggleX(g, i))}
            onCat={(i) => setGame((g) => placeCat(g, i, autoMark))}
            onPaint={(cells, on, stroke) => setGame((g) => setX(g, cells, on, stroke))}
          />
        </div>
      </div>

      <div className="mt-3 min-h-[112px]">
        {hint ? (
          <div className="fade-up rounded-2xl bg-panel p-3 ring-1 ring-cpc-yellow/40">
            <p className="mb-2 text-center text-base font-semibold text-cpc-yellow">{hintText(hint)}</p>
            <div className="flex gap-2">
              {hint.kind === ONE && game.focus === null && (
                <Button className="flex-1 !py-2.5 !text-base" variant="primary" onClick={() => setGame((g) => requestHint(g, rules))}>
                  Ver la casilla
                </Button>
              )}
              {hint.kind === TRIAL && (
                <Button className="flex-1 !py-2.5 !text-base" variant="primary" onClick={() => setGame((g) => requestHint(g, rules))}>
                  Poner la X
                </Button>
              )}
              <Button className="flex-1 !py-2.5 !text-base" variant="ghost" onClick={() => setGame((g) => dismissHint(g))}>
                Entendido
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Button className="flex-1 !px-2" disabled={!canUndo(game)} onClick={() => setGame((g) => undo(g))}>
                Deshacer
              </Button>
              <Button
                className="flex-1 !px-2"
                disabled={game.status !== 'playing'}
                onClick={() => setGame((g) => requestHint(g, rules))}
              >
                Pista <span className="text-sm font-semibold text-cpc-yellow">+{nextCost} s</span>
              </Button>
            </div>
            <p className="text-center text-xs text-white/50">Toca o desliza: X · Toca dos veces o mantén pulsado: gato</p>
          </div>
        )}
      </div>

      {game.status === 'mistake' && (
        <Dialog title="Ahí no hay gato" tone="red">
          <p className="mb-5 text-white/80">Te has quedado sin vidas: el próximo error termina la partida.</p>
          <Button variant="primary" className="w-full" onClick={() => setGame((g) => acknowledge(g))}>
            Seguir
          </Button>
        </Dialog>
      )}
      {game.status === 'lost' && (
        <Dialog title="Fin de la partida" tone="red">
          <p className="mb-5 text-white/80">
            Ahí tampoco había gato. {lostNote}
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={retry}>
              Reintentar
            </Button>
            <Button variant="ghost" onClick={onBack}>
              {backLabel}
            </Button>
          </div>
        </Dialog>
      )}
      {game.status === 'timeup' && (
        <Dialog title="Tiempo agotado" tone="red">
          <p className="mb-5 text-white/80">
            El límite de este tramo es {formatTime(timeLimit)}. {lostNote}
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={retry}>
              Reintentar
            </Button>
            <Button variant="ghost" onClick={onBack}>
              {backLabel}
            </Button>
          </div>
        </Dialog>
      )}
      {game.status === 'won' && result && renderWin(result, retry)}
    </div>
  )
}
