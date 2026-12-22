import { useEffect, useRef } from 'react'
import type { LevelPack } from '../core/types'
import type { Progress } from '../storage'
import { Button, formatTime, Stars } from './common'

interface Props {
  pack: LevelPack
  progress: Progress
  onPlay: (level: number) => void
  onBack: () => void
}

/** Todos los niveles por tramos: se juega el siguiente o se repite uno superado. */
export function Levels({ pack, progress, onPlay, onBack }: Props) {
  const next = progress.completed + 1
  const current = useRef<HTMLButtonElement>(null)

  // Con llaves: scrollIntoView devuelve una promesa en Chrome reciente y React la tomaría por la limpieza
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
      <h1 className="mb-4 text-center text-3xl font-black text-cpc-yellow">Niveles</h1>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pb-4">
        {pack.tiers.map((t) => {
          const levels = Array.from({ length: t.count }, (_, k) => t.firstLevel + k)
          const stars = levels.reduce((sum, l) => sum + (progress.stars[l] ?? 0), 0)
          return (
            <section key={t.tier}>
              <h2 className="mb-2 flex items-baseline justify-between px-1 text-sm font-bold text-white/80">
                <span>
                  {t.name} · {t.n}×{t.n}
                </span>
                <span className="tabular-nums text-white/60">
                  <span className="text-cpc-yellow">★</span> {stars} / {t.count * 3}
                </span>
              </h2>
              <div className="grid grid-cols-5 gap-2 px-1">
                {levels.map((l) => {
                  const locked = l > next
                  const best = progress.best[l]
                  return (
                    <button
                      key={l}
                      type="button"
                      ref={l === Math.min(next, pack.levels.length) ? current : undefined}
                      disabled={locked}
                      onClick={() => onPlay(l)}
                      aria-label={locked ? `Nivel ${l}, bloqueado` : undefined}
                      className={`flex h-[72px] flex-col items-center justify-center rounded-xl leading-tight ${
                        locked ? 'bg-panel/50 text-white/25' : 'bg-panel-2 text-white active:bg-panel'
                      } ${l === next ? 'ring-2 ring-cpc-yellow' : ''}`}
                    >
                      <span className="text-lg font-extrabold tabular-nums">{l}</span>
                      {l < next && <Stars count={progress.stars[l] ?? 0} className="text-xs" />}
                      {progress.resumes[l] ? (
                        <span className="text-[11px] font-semibold text-cpc-orange">a medias</span>
                      ) : (
                        best !== undefined && (
                          <span className="text-[11px] tabular-nums text-white/60">{formatTime(best)}</span>
                        )
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <Button variant="primary" onClick={onBack}>
        Volver
      </Button>
    </div>
  )
}
