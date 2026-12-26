import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import triste from '../assets/triste.webp'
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
import { Art, Button, Dialog, EndScreen, formatTime } from './common'
import { Icon } from './Icon'
import { MenuContext, Shell } from './Shell'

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
  /** Tiempo de oro, en segundos. El reto diario no tiene. */
  gold?: number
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
  const { level, title, subtitle, timeLimit, gold, rules, autoMark, onBack, backLabel, lostNote, renderWin } = props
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
  const { open } = useContext(MenuContext)
  // Suena también con la partida parada en el menú
  useMusic(open || (game.status === 'won' ? result !== null : game.status !== 'playing'))

  // Reloj: avanza mientras se juega, con la app a la vista y sin el menú delante
  useEffect(() => {
    if (game.status !== 'playing' || open) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      if (document.visibilityState === 'visible') setGame((g) => tick(g, dt))
    }, 250)
    return () => window.clearInterval(id)
  }, [game.status, open])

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
    <Shell wide title={title} pill={subtitle} back={onBack}>
      <div className="flex gap-2 pt-2.5">
        <div className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-bar px-2 py-1.5 font-bold ring-1 ring-inset ring-line/50" role="group" aria-label={`Vidas: ${game.lives}`}>
          Vidas:
          <span className="flex gap-1">
            {Array.from({ length: Math.max(rules.lives, game.lives) }, (_, k) => (
              <Icon key={k} name={k < game.lives ? 'heart' : 'heartEmpty'} className={`h-5 w-5 ${k < game.lives ? 'text-[#fb5c60]' : 'text-cream/50'}`} />
            ))}
          </span>
        </div>
        <div className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-bar px-2 py-1.5 font-bold ring-1 ring-inset ring-line/50">
          <Icon name="clock" className="h-5 w-5 text-sun" />
          {gold === undefined && 'Tiempo: '}
          <span className={`tabular-nums ${low ? 'text-alert' : ''}`}>{formatTime(game.elapsed)}</span>
          {gold !== undefined && (
            <span role="img" aria-label={`Tiempo de oro: ${formatTime(gold)}`} className={`flex items-center gap-1 text-sm tabular-nums ${game.elapsed >= gold + 1 ? 'opacity-35' : ''}`}>
              <Icon name="medal" className="h-5 w-5" /> {formatTime(gold)}
            </span>
          )}
        </div>
      </div>
      <div className="mt-2 h-1.5 shrink-0 overflow-hidden rounded-full bg-panel">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${low ? 'bg-alert' : 'bg-sun'}`}
          style={{ width: `${(remaining / timeLimit) * 100}%` }}
        />
      </div>

      <div className="board-area my-2">
        <div className="board-fit">
          <Board
            game={game}
            wave={wave}
            onTap={(i) => setGame((g) => toggleX(g, i))}
            onCat={(i) => setGame((g) => placeCat(g, i, autoMark))}
            onPaint={(cells, on, stroke) => setGame((g) => setX(g, cells, on, stroke))}
          />
        </div>
      </div>

      <div className="flex min-h-[124px] flex-col justify-end">
        {hint ? (
          <div className="fade-up rounded-2xl bg-panel p-3">
            <p className="mb-2.5 text-center text-base font-bold leading-snug">{hintText(hint)}</p>
            <div className="flex gap-2">
              {hint.kind === ONE && game.focus === null && (
                <Button className="flex-1 !px-2 !py-2.5 !text-base" variant="primary" onClick={() => setGame((g) => requestHint(g, rules))}>
                  Ver la casilla
                </Button>
              )}
              {hint.kind === TRIAL && (
                <Button className="flex-1 !px-2 !py-2.5 !text-base" variant="primary" onClick={() => setGame((g) => requestHint(g, rules))}>
                  Poner la X
                </Button>
              )}
              <Button className="flex-1 !px-2 !py-2.5 !text-base" variant="ghost" onClick={() => setGame((g) => dismissHint(g))}>
                Entendido
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex gap-3">
              <Button className="flex flex-1 items-center justify-center gap-2 !px-2" variant="ghost" disabled={!canUndo(game)} onClick={() => setGame((g) => undo(g))}>
                <Icon name="undo" className="h-6 w-6 text-sun" /> Deshacer
              </Button>
              <Button
                className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap !px-2"
                variant="primary"
                disabled={game.status !== 'playing'}
                onClick={() => setGame((g) => requestHint(g, rules))}
              >
                <Icon name="bulb" /> Pista +{nextCost} s
              </Button>
            </div>
            <Help />
          </div>
        )}
      </div>

      {game.status === 'mistake' && (
        <Dialog title="Ahí no hay gato" tone="red">
          <p className="mb-5 text-cream/85">Te has quedado sin vidas: el próximo error termina la partida.</p>
          <Button variant="primary" className="w-full" onClick={() => setGame((g) => acknowledge(g))}>
            Seguir
          </Button>
        </Dialog>
      )}
      {(game.status === 'lost' || game.status === 'timeup') && (
        <EndScreen
          title={game.status === 'lost' ? 'Fin de la partida' : 'Tiempo agotado'}
          subtitle={`${title} · ${subtitle}`}
          art={<Art src={triste} />}
          footer={
            <>
              <Button variant="primary" className="!text-[22px]" onClick={retry}>
                Volver a intentar
              </Button>
              <Button variant="ghost" onClick={onBack}>
                {backLabel}
              </Button>
            </>
          }
        >
          <p className="text-lg font-bold">
            {game.status === 'lost' ? 'Te has quedado sin vidas.' : `El límite de este tablero es ${formatTime(timeLimit)}.`}
          </p>
          {lostNote && <p className="-mt-2 font-medium text-cream/80">{lostNote}</p>}
        </EndScreen>
      )}
      {game.status === 'won' && result && renderWin(result, retry)}
    </Shell>
  )
}

/** Cómo se marca, debajo del tablero. */
export function Help() {
  return <p className="text-center text-[13px] font-medium leading-snug text-cream/75">Un toque o deslizar: X · Dos toques o mantener: gato</p>
}
