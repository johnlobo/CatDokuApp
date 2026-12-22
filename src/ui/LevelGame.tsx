import { useRef } from 'react'
import type { Rules } from '../core/game'
import type { Level, Tier } from '../core/types'
import { finishLevel, saveResume, withoutResume, type Progress } from '../storage'
import { Button, Dialog, formatTime, Stars } from './common'
import { Game } from './Game'

interface Props {
  level: Level
  tier: Tier
  total: number
  rules: Rules
  progress: Progress
  onUpdate: (change: (p: Progress) => Progress) => void
  onNext: () => void
  /** Vuelve a la pantalla desde la que se entró: el menú o los niveles. */
  onBack: () => void
  backLabel: string
}

/** Uno de los 200 niveles. */
export function LevelGame({ level, tier, total, rules, progress, onUpdate, onNext, onBack, backLabel }: Props) {
  const number = level.level
  const previous = useRef<number | undefined>(undefined)

  return (
    <Game
      level={level}
      title={`Nivel ${number}`}
      subtitle={`${tier.name} · ${level.n}×${level.n}`}
      timeLimit={tier.timeLimit}
      rules={rules}
      autoMark={progress.autoMark}
      resume={progress.resumes[number]}
      onResume={(resume) => onUpdate((p) => saveResume(p, resume))}
      onLost={() => onUpdate((p) => withoutResume(p, number))}
      onWin={(result) => {
        previous.current = progress.best[number]
        onUpdate((p) => finishLevel(p, number, result))
      }}
      onBack={onBack}
      backLabel={backLabel}
      renderWin={({ time, stars }, retry) => (
        <Dialog title="¡Nivel superado!">
          <Stars count={stars} className="text-5xl" />
          <p className="mt-2 text-4xl font-extrabold tabular-nums">{formatTime(time)}</p>
          <p className="mb-5 mt-1 text-sm font-semibold text-white/70">
            {previous.current === undefined || time < previous.current ? (
              <span className="text-cpc-yellow">¡Nuevo récord!</span>
            ) : (
              <>Récord: {formatTime(previous.current)}</>
            )}
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={onNext}>
              {number === total ? 'Terminar' : `Nivel ${number + 1}`}
            </Button>
            {stars < 3 && <Button onClick={retry}>Repetir para las 3 estrellas</Button>}
            <Button variant="ghost" onClick={onBack}>
              {backLabel}
            </Button>
          </div>
        </Dialog>
      )}
    />
  )
}
