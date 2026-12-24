import { useRef } from 'react'
import duelo from '../assets/duelo.webp'
import type { Rules } from '../core/game'
import type { Level, Tier } from '../core/types'
import { finishLevel, saveResume, withoutResume, type Progress } from '../storage'
import { Art, Button, EndScreen, formatTime, Stars } from './common'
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
        <EndScreen
          title="¡Nivel superado!"
          subtitle={`Nivel ${number} · ${tier.name}`}
          art={<Art src={duelo} />}
          footer={
            <>
              <Button variant="primary" className="!text-[22px]" onClick={onNext}>
                {number === total ? 'Terminar' : `Nivel ${number + 1}`}
              </Button>
              {stars < 3 && <Button onClick={retry}>Repetir para las 3 estrellas</Button>}
              <Button variant="ghost" onClick={onBack}>
                {backLabel}
              </Button>
            </>
          }
        >
          <Stars count={stars} size="h-12 w-12" />
          <div>
            <p className="font-display text-4xl font-extrabold tabular-nums">{formatTime(time)}</p>
            <p className="mt-1 font-bold text-cream/75">
              {previous.current === undefined || time < previous.current ? (
                <span className="text-sun">¡Nuevo récord!</span>
              ) : (
                <>Récord: {formatTime(previous.current)}</>
              )}
            </p>
          </div>
        </EndScreen>
      )}
    />
  )
}
