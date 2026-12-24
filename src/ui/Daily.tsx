import { useState } from 'react'
import calendario from '../assets/calendario.webp'
import { bestStreak, dailyLevel, dayLabel, shareText, streak, untilNext, type DailyPack } from '../core/daily'
import type { Rules } from '../core/game'
import type { Tier } from '../core/types'
import { failDaily, finishDaily, saveDailyResume, type Progress } from '../storage'
import { Button, EndScreen, formatTime, ShareButton, Stars } from './common'
import { Game } from './Game'
import { Icon } from './Icon'
import { Shell } from './Shell'
import { Week } from './Week'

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
      backLabel="Volver al inicio"
      lostNote="Puedes volver a intentarlo hoy, por una estrella."
      renderWin={() =>
        saved && (
          <EndScreen
            title="¡Reto superado!"
            subtitle={`${dayLabel(pack.start, day)} · ${level.n}×${level.n}`}
            art={<Week results={progress.daily.results} today={day} />}
            footer={
              <>
                <ShareButton text={textFor(pack, progress, day)} />
                <Button variant="ghost" onClick={onBack}>
                  Volver al inicio
                </Button>
              </>
            }
          >
            <Stars count={saved.stars} size="h-12 w-12" />
            <p className="text-xl font-bold tabular-nums">Tiempo {formatTime(saved.time)}</p>
            <Streak count={streak(progress.daily.results, day)} />
          </EndScreen>
        )
      }
    />
  )
}

/** La racha, con su llama. */
function Streak({ count }: { count: number }) {
  return (
    <div className="flex w-full items-center justify-center gap-4 rounded-2xl bg-panel px-4 py-3">
      <Icon name="flame" className="h-11 w-11" />
      <span className="h-10 w-px bg-line/60" />
      <span className="text-left leading-tight">
        <span className="block font-bold">Racha actual</span>
        <span className="font-display text-2xl font-extrabold">{days(count)}</span>
      </span>
    </div>
  )
}

interface IntroProps {
  pack: DailyPack
  today: number
  progress: Progress
  onPlay: () => void
  onBack: () => void
}

/** La portada del reto de hoy, antes de jugarlo. */
export function DailyIntro({ pack, today, progress, onPlay, onBack }: IntroProps) {
  const label = dayLabel(pack.start, today)
  const weekday = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][(today - 1) % 7]
  const { n } = dailyLevel(pack, today)
  return (
    <Shell>
      <h1 className="pt-4 text-center text-4xl font-extrabold">Reto diario</h1>
      <p className="mt-1 text-center text-lg font-medium">
        {label} · {n}×{n}
      </p>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-6 overflow-y-auto py-4">
        <div className="relative mx-auto w-full max-w-[380px]" style={{ containerType: 'inline-size' }}>
          <img src={calendario} alt="" draggable={false} className="pointer-events-none w-full" />
          <div className="absolute text-center font-display font-extrabold" style={{ left: '61%', width: '25%', top: '15%', fontSize: '5cqw', lineHeight: 1.6, transform: 'rotate(2deg)' }}>
            {weekday}
          </div>
        </div>
        <Streak count={streak(progress.daily.results, today)} />
      </div>
      <div className="flex flex-col gap-3">
        <Button variant="primary" className="!text-[22px]" onClick={onPlay}>
          {progress.daily.resume?.level === today ? 'Continuar el reto' : 'Jugar reto de hoy'}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          Volver
        </Button>
      </div>
    </Shell>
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
  const minutes = Math.ceil(untilNext(now) / 60_000)
  const stats: [string, number][] = [
    ['Mejor racha', bestStreak(results)],
    ['Superados', Object.keys(results).length],
  ]
  return (
    <Shell>
      <h1 className="pt-3 text-center text-3xl font-extrabold">¡Reto completado!</h1>
      <p className="text-center font-medium text-cream/80">
        N.º {today} · {dayLabel(pack.start, today)}
      </p>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-3 text-center">
        <Week results={results} today={today} />
        <Stars count={result.stars} size="h-11 w-11" className="w-full" />
        <p className="text-xl font-bold tabular-nums">Tiempo {formatTime(result.time)}</p>
        <Streak count={streak(results, today)} />
        <div className="grid grid-cols-2 gap-3">
          {stats.map(([name, value]) => (
            <div key={name} className="rounded-2xl bg-panel p-3 text-center">
              <div className="font-display text-2xl font-extrabold tabular-nums">{value}</div>
              <div className="text-sm font-medium text-cream/75">{name}</div>
            </div>
          ))}
        </div>
        <p className="text-sm font-medium text-cream/75">
          Próximo reto en {minutes >= 60 ? `${Math.floor(minutes / 60)} h ` : ''}
          {minutes % 60} min
        </p>
      </div>
      <div className="flex flex-col gap-3 pt-2">
        <ShareButton text={textFor(pack, progress, today)} />
        <Button variant="ghost" onClick={onBack}>
          Volver al inicio
        </Button>
      </div>
    </Shell>
  )
}
