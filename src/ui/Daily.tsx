import { useState } from 'react'
import { bestStreak, dailyLevel, dayLabel, shareText, streak, untilNext, type DailyPack } from '../core/daily'
import type { Rules } from '../core/game'
import type { Tier } from '../core/types'
import { failDaily, finishDaily, saveDailyResume, type Progress } from '../storage'
import { Cat } from './Cat'
import { Button, Dialog, formatTime, Stars } from './common'
import { Game } from './Game'

/** Abre el menú de compartir del móvil; donde no lo hay, copia el texto. */
function ShareButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Compartir')
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return // cerrado sin compartir
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setLabel('¡Copiado!')
    } catch {
      setLabel('No se ha podido compartir')
    }
    window.setTimeout(() => setLabel('Compartir'), 2000)
  }
  return (
    <Button variant="primary" onClick={() => void share()}>
      {label}
    </Button>
  )
}

function textFor(pack: DailyPack, progress: Progress, day: number): string {
  const { results } = progress.daily
  return shareText({
    day,
    date: dayLabel(pack.start, day),
    n: dailyLevel(pack, day).n,
    result: results[day],
    streak: streak(results, day),
    url: location.origin + location.pathname,
  })
}

const days = (count: number) => (count === 1 ? '1 día' : `${count} días`)

interface GameProps {
  pack: DailyPack
  day: number
  tiers: Tier[]
  rules: Rules
  progress: Progress
  onUpdate: (change: (p: Progress) => Progress) => void
  onBack: () => void
}

/** La partida del reto de un día. Una vez superado no se repite. */
export function DailyGame({ pack, day, tiers, rules, progress, onUpdate, onBack }: GameProps) {
  const [level] = useState(() => dailyLevel(pack, day))
  const tier = tiers.find((t) => t.n === level.n)!
  const saved = progress.daily.results[day]

  return (
    <Game
      level={level}
      title="Reto diario"
      subtitle={`${dayLabel(pack.start, day)} · ${level.n}×${level.n}`}
      timeLimit={tier.timeLimit}
      rules={rules}
      autoMark={progress.autoMark}
      resume={progress.daily.resume ?? undefined}
      onResume={(resume) => onUpdate((p) => saveDailyResume(p, resume))}
      onLost={() => onUpdate((p) => failDaily(p, day))}
      onWin={(result) => onUpdate((p) => finishDaily(p, day, result))}
      onBack={onBack}
      backLabel="Menú"
      lostNote="Puedes volver a intentarlo hoy, por una estrella."
      renderWin={() =>
        saved && (
          <Dialog title="¡Reto superado!">
            <Stars count={saved.stars} className="text-5xl" />
            <p className="mt-2 text-4xl font-extrabold tabular-nums">{formatTime(saved.time)}</p>
            <p className="mb-5 mt-1 text-sm font-semibold text-cpc-yellow">
              Racha: {days(streak(progress.daily.results, day))}
            </p>
            <div className="flex flex-col gap-2">
              <ShareButton text={textFor(pack, progress, day)} />
              <Button variant="ghost" onClick={onBack}>
                Menú
              </Button>
            </div>
          </Dialog>
        )
      }
    />
  )
}

interface DoneProps {
  pack: DailyPack
  now: Date
  today: number
  progress: Progress
  onBack: () => void
}

/** El reto de hoy ya superado: resultado, semana, racha y cuánto falta para el siguiente. */
export function DailyDone({ pack, now, today, progress, onBack }: DoneProps) {
  const { results } = progress.daily
  const result = results[today]
  const monday = today - ((today - 1) % 7)
  const minutes = Math.ceil(untilNext(now) / 60_000)
  const stats: [string, number][] = [
    ['Racha', streak(results, today)],
    ['Mejor racha', bestStreak(results)],
    ['Superados', Object.keys(results).length],
  ]
  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
      <h1 className="text-center text-3xl font-black text-cpc-yellow">Reto diario</h1>
      <p className="mb-4 text-center text-sm text-white/60">
        N.º {today} · {dayLabel(pack.start, today)}
      </p>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        <div className="rounded-2xl bg-panel p-5 text-center">
          <Stars count={result.stars} className="text-5xl" />
          <p className="mt-2 text-4xl font-extrabold tabular-nums">{formatTime(result.time)}</p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((name, k) => {
            const day = monday + k
            return (
              <div key={name} className="text-center">
                <div className="mb-1 text-xs font-bold text-white/60">{name}</div>
                <div
                  role="img"
                  aria-label={results[day] ? 'superado' : day > today ? 'pendiente' : 'sin superar'}
                  className={`flex aspect-square items-center justify-center rounded-xl text-white/30 ${day > today ? 'bg-panel/50' : 'bg-panel-2'} ${day === today ? 'ring-2 ring-cpc-yellow' : ''}`}
                >
                  {results[day] ? <Cat className="h-[80%] w-[80%]" /> : day < today ? '–' : ''}
                </div>
              </div>
            )
          })}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {stats.map(([name, value]) => (
            <div key={name} className="rounded-2xl bg-panel p-3 text-center">
              <div className="text-2xl font-extrabold tabular-nums">{value}</div>
              <div className="text-xs text-white/60">{name}</div>
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-white/60">
          Próximo reto en {minutes >= 60 ? `${Math.floor(minutes / 60)} h ` : ''}
          {minutes % 60} min
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <ShareButton text={textFor(pack, progress, today)} />
        <Button variant="ghost" onClick={onBack}>
          Menú
        </Button>
      </div>
    </div>
  )
}
