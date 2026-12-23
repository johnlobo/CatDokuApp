import { useEffect, useState } from 'react'
import { streak } from '../core/daily'
import type { Tier } from '../core/types'
import type { Progress } from '../storage'
import { Cat } from './Cat'
import { Button, Dialog, formatTime, Stars } from './common'
import { onlineText, useHome } from './Friends'
import { PLAYER_COLORS } from './palette'

type Option = 'autoMark' | 'music' | 'sound'
const OPTIONS: [Option, string][] = [
  ['autoMark', 'Auto marcado'],
  ['music', 'Música'],
  ['sound', 'Sonidos'],
]

interface Props {
  progress: Progress
  total: number
  tiers: Tier[]
  /** El reto de hoy, si se han podido cargar los retos. */
  daily: { today: number; n: number } | null
  onDaily: () => void
  onPlay: () => void
  onLevels: () => void
  onRules: () => void
  onMulti: () => void
  onToggle: (option: Option) => void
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
    <div className="relative mx-auto w-full max-w-[250px]">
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

export function Menu({ progress, total, tiers, daily, onDaily, onPlay, onLevels, onRules, onMulti, onToggle, onReset }: Props) {
  const [confirm, setConfirm] = useState(false)
  const online = onlineText(useHome().me?.friends ?? [])
  const done = progress.completed >= total
  const next = Math.min(progress.completed + 1, total)
  const tier = [...tiers].reverse().find((t) => t.firstLevel <= next) ?? tiers[0]
  const resuming = progress.resumes[next] !== undefined
  const hasProgress = progress.completed > 0 || Object.keys(progress.resumes).length > 0 || Object.keys(progress.daily.results).length > 0 || progress.daily.resume !== null
  const stars = Object.values(progress.stars).reduce((a, b) => a + b, 0)

  const result = daily ? progress.daily.results[daily.today] : undefined
  const run = daily ? streak(progress.daily.results, daily.today) : 0

  return (
    <div className="mx-auto flex h-full max-w-md flex-col overflow-y-auto px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
      <h1 className="mb-4 text-center text-5xl font-black tracking-tight text-cpc-yellow drop-shadow-[0_3px_0_#800000]">
        CatDoku
      </h1>
      <Showcase />

      <div className="mt-5 rounded-2xl bg-panel p-4">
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

      <div className="mt-4 flex flex-col gap-3">
        {done ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-bold text-cpc-yellow">
            ¡Has superado los {total} niveles!
          </p>
        ) : (
          <Button variant="primary" onClick={onPlay}>
            {resuming ? `Continuar nivel ${next}` : `Jugar nivel ${next}`}
          </Button>
        )}
        {daily && (
          <Button className="flex items-center justify-between gap-2" onClick={onDaily}>
            <span className="text-left leading-tight">
              Reto diario
              <span className="block text-xs font-semibold text-white/60">
                {result
                  ? `Superado en ${formatTime(result.time)}`
                  : `${progress.daily.resume?.level === daily.today ? 'A medias' : 'Hoy'} · ${daily.n}×${daily.n}`}
              </span>
            </span>
            {result ? <Stars count={result.stars} /> : run > 0 && <span className="text-sm text-cpc-yellow">Racha: {run}</span>}
          </Button>
        )}
        <Button className="flex items-center justify-between gap-2" onClick={onMulti}>
          <span className="text-left leading-tight">
            Multijugador
            <span className={`block text-xs font-semibold ${online ? 'text-[#6fe58a]' : 'text-white/60'}`}>{online ?? 'En directo, con tus amigos'}</span>
          </span>
          <span className="flex">
            <Cat className="h-8 w-8" fur={PLAYER_COLORS[1]} />
            <Cat className="-ml-2 h-8 w-8" fur={PLAYER_COLORS[0]} />
          </span>
        </Button>
        <div className="flex gap-3">
          <Button className="flex-1 !px-2" onClick={onLevels}>
            Niveles
          </Button>
          <Button className="flex-1 !px-2" onClick={onRules}>
            Reglas
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {OPTIONS.map(([option, name]) => (
            <Button key={option} className="!px-1 !py-2 leading-tight" onClick={() => onToggle(option)}>
              <span className="block whitespace-nowrap text-xs font-semibold text-white/70">{name}</span>{' '}
              <span className={progress[option] ? 'text-cpc-yellow' : 'text-white/60'}>{progress[option] ? 'Sí' : 'No'}</span>
            </Button>
          ))}
        </div>
        <button
          type="button"
          disabled={!hasProgress}
          onClick={() => setConfirm(true)}
          className="py-2 text-sm font-semibold text-white/60 disabled:opacity-40"
        >
          Borrar progreso
        </button>
      </div>

      {confirm && (
        <Dialog title="¿Borrar todo el progreso?" tone="red">
          <p className="mb-5 text-white/80">Se pierden los niveles superados, las estrellas, los récords, la racha del reto diario y las partidas a medias.</p>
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
