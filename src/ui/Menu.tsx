import { useEffect, useState } from 'react'
import type { Tier } from '../core/types'
import type { Progress } from '../storage'
import { Cat } from './Cat'
import { Button, Dialog } from './common'

interface Props {
  progress: Progress
  total: number
  tiers: Tier[]
  onPlay: () => void
  onLevels: () => void
  onRules: () => void
  onToggleAutoMark: () => void
  onReset: () => void
}

/** El escaparate del menú: dos gatos que parpadean de vez en cuando. */
function Showcase() {
  const [sleepy, setSleepy] = useState<0 | 1 | null>(null)
  useEffect(() => {
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => {
        setSleepy(Math.random() < 0.5 ? 0 : 1)
        window.setTimeout(() => setSleepy(null), 220)
        schedule()
      }, 2500 + Math.random() * 2500)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="relative mx-auto w-full max-w-xs">
      <div className="flex h-7 overflow-hidden rounded-t-xl">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className={`flex-1 ${i % 2 ? 'bg-white' : 'bg-[#e0262d]'}`} />
        ))}
      </div>
      <div className="flex items-end justify-around rounded-b-2xl bg-[#0b5c66] px-4 pb-0 pt-5 ring-4 ring-[#7a3a12]">
        <Cat className="w-[38%]" fur="#a7a3b5" closed={sleepy === 0} />
        <Cat className="w-[38%]" closed={sleepy === 1} />
      </div>
      <div className="mx-[-8px] h-3 rounded-full bg-cpc-orange" />
    </div>
  )
}

export function Menu({ progress, total, tiers, onPlay, onLevels, onRules, onToggleAutoMark, onReset }: Props) {
  const [confirm, setConfirm] = useState(false)
  const done = progress.completed >= total
  const next = Math.min(progress.completed + 1, total)
  const tier = [...tiers].reverse().find((t) => t.firstLevel <= next) ?? tiers[0]
  const resuming = progress.resumes[next] !== undefined
  const hasProgress = progress.completed > 0 || Object.keys(progress.resumes).length > 0
  const stars = Object.values(progress.stars).reduce((a, b) => a + b, 0)

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
      <h1 className="mb-6 text-center text-5xl font-black tracking-tight text-cpc-yellow drop-shadow-[0_3px_0_#800000]">
        CatDoku
      </h1>
      <Showcase />

      <div className="mt-8 rounded-2xl bg-panel p-4">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-bold text-white/80">{done ? 'Todos superados' : `${tier.name} · ${tier.n}×${tier.n}`}</span>
          <span className="tabular-nums text-white/60">
            <span className="text-cpc-yellow">★ {stars}</span> · {progress.completed} / {total}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ink">
          <div className="h-full rounded-full bg-cpc-orange" style={{ width: `${(progress.completed / total) * 100}%` }} />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {done ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-bold text-cpc-yellow">
            ¡Has superado los {total} niveles!
          </p>
        ) : (
          <Button variant="primary" onClick={onPlay}>
            {resuming ? `Continuar nivel ${next}` : `Jugar nivel ${next}`}
          </Button>
        )}
        <div className="flex gap-3">
          <Button className="flex-1 !px-2" onClick={onLevels}>
            Niveles
          </Button>
          <Button className="flex-1 !px-2" onClick={onRules}>
            Reglas
          </Button>
        </div>
        <Button onClick={onToggleAutoMark}>
          Auto marcado: <span className="text-cpc-yellow">{progress.autoMark ? 'Sí' : 'No'}</span>
        </Button>
        <Button variant="ghost" disabled={!hasProgress} onClick={() => setConfirm(true)}>
          Borrar progreso
        </Button>
      </div>

      {confirm && (
        <Dialog title="¿Borrar todo el progreso?" tone="red">
          <p className="mb-5 text-white/80">Se pierden los niveles superados, las estrellas, los récords y las partidas a medias.</p>
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              onClick={() => {
                setConfirm(false)
                onReset()
              }}
            >
              Borrar
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
