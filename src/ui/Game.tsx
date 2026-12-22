import { useEffect, useRef, useState } from 'react'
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
import type { Level, Tier } from '../core/types'
import { withoutResume, type Progress, type Resume } from '../storage'
import { Board } from './Board'
import { Button, Dialog, formatTime, Stars } from './common'

interface Props {
  level: Level
  tier: Tier
  total: number
  rules: Rules
  progress: Progress
  onProgress: (p: Progress) => void
  onNext: () => void
  /** Vuelve a la pantalla desde la que se entró: el menú o los niveles. */
  onBack: () => void
  backLabel: string
}

function start(level: Level, tier: Tier, rules: Rules, resume: Resume | undefined): GameState {
  const game = newGame(level, tier.timeLimit, rules)
  if (!resume || resume.level !== level.level || resume.marks.length !== game.marks.length) return game
  return { ...game, marks: resume.marks, elapsed: resume.elapsed, lives: resume.lives, hintsUsed: resume.hintsUsed }
}

export function Game({ level, tier, total, rules, progress, onProgress, onNext, onBack, backLabel }: Props) {
  const [game, setGame] = useState(() => start(level, tier, rules, progress.resumes[level.level]))
  const [wave, setWave] = useState(false)
  const [showWin, setShowWin] = useState(false)
  const result = useRef<{ time: number; previous: number | undefined; stars: number } | null>(null)
  const progressRef = useRef(progress)
  progressRef.current = progress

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

  // Guardar la partida a medias, o el resultado al terminar
  useEffect(() => {
    const p = progressRef.current
    if (game.status === 'playing' || game.status === 'mistake') {
      const resume: Resume = {
        level: game.level,
        marks: game.marks,
        elapsed: Math.floor(game.elapsed),
        lives: game.lives,
        hintsUsed: game.hintsUsed,
      }
      const old = p.resumes[game.level]
      if (
        old &&
        old.elapsed === resume.elapsed &&
        old.lives === resume.lives &&
        old.hintsUsed === resume.hintsUsed &&
        old.marks.every((m, i) => m === resume.marks[i])
      )
        return
      onProgress({ ...p, resumes: { ...p.resumes, [game.level]: resume } })
      return
    }
    if (game.status === 'won' && !result.current) {
      const time = Math.floor(game.elapsed)
      const previous = p.best[game.level]
      const stars = starsFor(game, rules)
      result.current = { time, previous, stars }
      const best = previous === undefined || time < previous ? { ...p.best, [game.level]: time } : p.best
      onProgress({
        ...withoutResume(p, game.level),
        completed: Math.max(p.completed, game.level),
        best,
        stars: { ...p.stars, [game.level]: Math.max(stars, p.stars[game.level] ?? 0) },
      })
      setWave(true)
      const cats = game.n
      window.setTimeout(() => setShowWin(true), cats * 90 + 600)
      return
    }
    if ((game.status === 'lost' || game.status === 'timeup') && p.resumes[game.level]) onProgress(withoutResume(p, game.level))
  }, [game, onProgress, rules])

  const retry = () => {
    result.current = null
    setWave(false)
    setShowWin(false)
    setGame(newGame(level, tier.timeLimit, rules))
  }

  const hint = game.hint
  const nextCost = (game.hintsUsed + 1) * rules.hintCostSeconds
  const remaining = Math.max(0, tier.timeLimit - game.elapsed)
  const low = remaining < 60
  const last = level.level === total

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
          <div className="whitespace-nowrap text-lg font-extrabold leading-tight">Nivel {level.level}</div>
          <div className="truncate text-sm text-white/60">
            {tier.name} · {level.n}×{level.n}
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
          style={{ width: `${(remaining / tier.timeLimit) * 100}%` }}
        />
      </div>

      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-[min(100%,calc(100dvh-270px))]">
          <Board
            game={game}
            wave={wave}
            onTap={(i) => setGame((g) => toggleX(g, i))}
            onCat={(i) => setGame((g) => placeCat(g, i, progress.autoMark))}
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
          <p className="mb-5 text-white/80">Ahí tampoco había gato.</p>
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
          <p className="mb-5 text-white/80">El límite de este tramo es {formatTime(tier.timeLimit)}.</p>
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
      {game.status === 'won' && showWin && result.current && (
        <Dialog title="¡Nivel superado!">
          <Stars count={result.current.stars} className="text-5xl" />
          <p className="mt-2 text-4xl font-extrabold tabular-nums">{formatTime(result.current.time)}</p>
          <p className="mb-5 mt-1 text-sm font-semibold text-white/70">
            {result.current.previous === undefined || result.current.time < result.current.previous ? (
              <span className="text-cpc-yellow">¡Nuevo récord!</span>
            ) : (
              <>Récord: {formatTime(result.current.previous)}</>
            )}
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={onNext}>
              {last ? 'Terminar' : `Nivel ${level.level + 1}`}
            </Button>
            {result.current.stars < 3 && <Button onClick={retry}>Repetir para las 3 estrellas</Button>}
            <Button variant="ghost" onClick={onBack}>
              {backLabel}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
