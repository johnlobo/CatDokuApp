import { useEffect, useRef } from 'react'
import type { LevelPack } from '../core/types'
import type { Progress } from '../storage'
import { Cat } from './Cat'
import { Button, formatTime, Stars } from './common'
import { Icon } from './Icon'
import { FUR, PLAYER_COLORS, REGION_COLORS } from './palette'
import { Shell } from './Shell'

interface Props {
  pack: LevelPack
  progress: Progress
  onPlay: (level: number) => void
  onBack: () => void
}

const FURS = [FUR.orange, FUR.grey, ...PLAYER_COLORS.slice(1)]
const PAPERS = [9, 1, 3, 4, 0, 2].map((k) => REGION_COLORS[k])

/** El álbum: cada nivel superado es un cromo con su gato. Se juega el siguiente o se repite uno. */
export function Levels({ pack, progress, onPlay, onBack }: Props) {
  const next = progress.completed + 1
  const current = useRef<HTMLButtonElement>(null)

  // Con llaves: scrollIntoView devuelve una promesa en Chrome reciente y React la tomaría por la limpieza
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <Shell>
      <h1 className="py-3 text-center text-3xl font-extrabold">Álbum de gatos</h1>
      <div className="-mx-2 mb-3 min-h-0 flex-1 space-y-4 overflow-y-auto rounded-3xl">
        {pack.tiers.map((t) => {
          const levels = Array.from({ length: t.count }, (_, k) => t.firstLevel + k)
          const stars = levels.reduce((sum, l) => sum + (progress.stars[l] ?? 0), 0)
          return (
            <section key={t.tier} className="rounded-3xl bg-panel p-3">
              <h2 className="mb-2.5 flex items-center justify-between px-1 font-bold">
                <span>
                  {t.name} · {t.n}×{t.n}
                </span>
                <span className="flex items-center gap-1 font-sans text-sm tabular-nums text-cream/80">
                  <Icon name="star" className="h-4 w-4 text-sun" /> {stars} / {t.count * 3}
                </span>
              </h2>
              <div className="grid grid-cols-5 gap-2">
                {levels.map((l) => {
                  const locked = l > next
                  const done = l < next
                  const best = progress.best[l]
                  return (
                    <button
                      key={l}
                      type="button"
                      ref={l === Math.min(next, pack.levels.length) ? current : undefined}
                      disabled={locked}
                      onClick={() => onPlay(l)}
                      aria-label={locked ? `Nivel ${l}, bloqueado` : undefined}
                      style={done ? { background: PAPERS[(l * 7) % PAPERS.length] } : undefined}
                      className={`flex h-[92px] flex-col items-center justify-center rounded-xl leading-tight ${
                        done ? 'text-ink active:brightness-95' : locked ? 'bg-ink/45 text-cream/45' : 'bg-ink text-cream ring-[3px] ring-inset ring-sun'
                      }`}
                    >
                      <span className={`font-display font-extrabold tabular-nums ${done ? 'text-sm leading-tight' : 'text-xl'}`}>{l}</span>
                      {done && <Cat className="h-8 w-10" fur={FURS[(l * 5) % FURS.length]} />}
                      {locked && <Icon name="lock" className="h-4 w-4" />}
                      {done && <Stars count={progress.stars[l] ?? 0} size="h-3 w-3" className="mt-0.5 rounded-full bg-ink px-1.5 py-[3px]" />}
                      {progress.resumes[l] ? (
                        <span className={`text-[11px] font-bold ${done ? '' : 'text-sun'}`}>a medias</span>
                      ) : (
                        best !== undefined && <span className="text-[11px] font-bold tabular-nums">{formatTime(best)}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <Button variant="ghost" onClick={onBack}>
        Volver
      </Button>
    </Shell>
  )
}
