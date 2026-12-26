import { useRef } from 'react'
import duelo from '../assets/duelo.webp'
import type { Rules } from '../core/game'
import type { LevelPack } from '../core/types'
import { isOpen, labelOf, nextLevel, worldOf, worldsOf } from '../core/worlds'
import { finishLevel, saveResume, withoutResume, type Progress } from '../storage'
import { Art, Button, EndScreen, formatTime, Stars } from './common'
import { Game } from './Game'
import { Icon } from './Icon'

interface Props {
  pack: LevelPack
  /** El número del tablero. */
  number: number
  rules: Rules
  progress: Progress
  onUpdate: (change: (p: Progress) => Progress) => void
  /** Juega otro nivel, o vuelve si no queda ninguno. */
  onNext: (level: number | null) => void
  /** Vuelve a la pantalla desde la que se entró: el menú o el mundo. */
  onBack: () => void
  backLabel: string
}

/** Un nivel del álbum. */
export function LevelGame({ pack, number, rules, progress, onUpdate, onNext, onBack, backLabel }: Props) {
  const level = pack.levels[number - 1]
  const world = worldOf(pack, number)
  const label = labelOf(pack, number)
  const title = world.number ? `Nivel ${label}` : label
  const boss = world.number > 0 && world.levels.at(-1) === number
  const previous = useRef<number | undefined>(undefined)
  /** Mundos que ha abierto esta partida. */
  const opened = useRef<string[]>([])

  return (
    <Game
      level={level}
      title={title}
      subtitle={`${boss ? 'Jefe · ' : ''}${level.n}×${level.n}`}
      timeLimit={pack.limits[level.n]}
      gold={level.gold}
      rules={rules}
      autoMark={progress.autoMark}
      resume={progress.resumes[number]}
      onResume={(resume) => onUpdate((p) => saveResume(p, resume))}
      onLost={() => onUpdate((p) => withoutResume(p, number))}
      onWin={(result) => {
        previous.current = progress.best[number]
        const after = finishLevel(progress, number, result)
        opened.current = worldsOf(pack)
          .filter((w) => isOpen(pack, after, w) && !isOpen(pack, progress, w))
          .map((w) => w.name)
        onUpdate((p) => finishLevel(p, number, result))
      }}
      onBack={onBack}
      backLabel={backLabel}
      renderWin={({ time, stars }, retry) => {
        const next = nextLevel(pack, progress)
        const gold = time <= level.gold
        return (
        <EndScreen
          title="¡Nivel superado!"
          subtitle={`${title} · ${world.name}`}
          art={<Art src={duelo} />}
          footer={
            <>
              <Button variant="primary" className="!text-[22px]" onClick={() => onNext(next)}>
                {next === null ? 'Terminar' : `Jugar ${labelOf(pack, next)}`}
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
            <p className={`mt-2 flex items-center justify-center gap-2 font-bold ${gold ? 'text-sun' : 'text-cream/75'}`}>
              <Icon name="medal" className={`h-7 w-7 ${gold ? '' : 'opacity-40'}`} />
              {gold ? '¡Tiempo de oro!' : `Oro: ${formatTime(level.gold)}`}
            </p>
          </div>
          {opened.current.length > 0 && (
            <p className="rounded-2xl bg-panel px-4 py-2.5 font-bold">
              Se abre: <span className="text-sun">{opened.current.join(', ')}</span>
            </p>
          )}
        </EndScreen>
        )
      }}
    />
  )
}
