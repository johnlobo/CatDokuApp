import { useCallback, useEffect, useRef, useState } from 'react'
import { setAudioOptions, useAudioUnlock, useMusic } from './audio/player'
import { dailyLevel, dayNumber, type DailyPack } from './core/daily'
import type { LevelPack } from './core/types'
import { EMPTY_PROGRESS, loadProgress, saveProgress, type Progress } from './storage'
import { DailyDone, DailyGame } from './ui/Daily'
import { LevelGame } from './ui/LevelGame'
import { Levels } from './ui/Levels'
import { Menu } from './ui/Menu'
import { Rules } from './ui/Rules'
import { Tutorial } from './ui/Tutorial'

type Home = 'menu' | 'levels'
type Screen =
  | { name: Home }
  | { name: 'daily' }
  | { name: 'dailyGame'; day: number }
  | { name: 'rules' }
  | { name: 'tutorial' }
  | { name: 'game'; level: number; run: number; from: Home }

/** La hora, al día cada medio minuto y al volver a la app: a medianoche cambia el reto. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const id = window.setInterval(refresh, 30_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return now
}

export default function App() {
  const [pack, setPack] = useState<LevelPack | null>(null)
  const [daily, setDaily] = useState<DailyPack | null>(null)
  const [error, setError] = useState(false)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [screen, setScreen] = useState<Screen>(() => ({ name: progress.tutorial ? 'menu' : 'tutorial' }))
  const now = useNow()
  useAudioUnlock()
  useEffect(() => setAudioOptions(progress.music, progress.sound), [progress.music, progress.sound])
  useMusic(screen.name !== 'game' && screen.name !== 'dailyGame' && screen.name !== 'tutorial')

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}levels.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setPack)
      .catch(() => setError(true))
    // Sin los retos el juego sigue: solo falta su botón en el menú
    fetch(`${import.meta.env.BASE_URL}daily.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setDaily)
      .catch(() => {})
  }, [])

  const latest = useRef(progress)
  const update = useCallback((change: (p: Progress) => Progress) => {
    const next = change(latest.current)
    if (next === latest.current) return
    latest.current = next
    setProgress(next)
    saveProgress(next)
  }, [])

  if (error) return <p className="p-8 text-center">No se han podido cargar los niveles.</p>
  if (!pack) return <p className="p-8 text-center text-white/60">Cargando…</p>

  const total = pack.levels.length
  const rules = { lives: pack.lives, hintCostSeconds: pack.hintCostSeconds }
  const menu = () => setScreen({ name: 'menu' })
  const today = daily ? dayNumber(daily.start, now) : 0
  const play = (level: number, from: Home) => setScreen({ name: 'game', level, run: Date.now(), from })

  const next = Math.min(progress.completed + 1, total)
  const openDaily = () => setScreen(progress.daily.results[today] ? { name: 'daily' } : { name: 'dailyGame', day: today })

  if (screen.name === 'tutorial') {
    const leave = (go: () => void) => () => {
      update((p) => (p.tutorial ? p : { ...p, tutorial: true }))
      go()
    }
    return (
      <Tutorial
        playLabel={progress.resumes[next] ? `Continuar nivel ${next}` : `Jugar nivel ${next}`}
        onPlay={leave(() => play(next, 'menu'))}
        onDaily={daily && today >= 1 ? leave(openDaily) : undefined}
        onExit={leave(menu)}
      />
    )
  }
  if (screen.name === 'rules') return <Rules pack={pack} onTutorial={() => setScreen({ name: 'tutorial' })} onBack={menu} />
  if (screen.name === 'dailyGame' && daily)
    return (
      <DailyGame
        key={screen.day}
        pack={daily}
        day={screen.day}
        tiers={pack.tiers}
        rules={rules}
        progress={progress}
        onUpdate={update}
        onBack={menu}
      />
    )
  if (screen.name === 'daily' && daily && progress.daily.results[today])
    return <DailyDone pack={daily} now={now} today={today} progress={progress} onBack={menu} />
  if (screen.name === 'levels')
    return (
      <Levels
        pack={pack}
        progress={progress}
        onPlay={(level) => play(level, 'levels')}
        onBack={menu}
      />
    )
  if (screen.name === 'game') {
    const level = pack.levels[screen.level - 1]
    const tier = pack.tiers.find((t) => t.tier === level.tier)!
    return (
      <LevelGame
        key={screen.run}
        level={level}
        tier={tier}
        total={total}
        rules={rules}
        progress={progress}
        onUpdate={update}
        onNext={() => (screen.level >= total ? menu() : play(screen.level + 1, screen.from))}
        onBack={() => setScreen({ name: screen.from })}
        backLabel={screen.from === 'levels' ? 'Niveles' : 'Menú'}
      />
    )
  }
  return (
    <Menu
      progress={progress}
      total={total}
      tiers={pack.tiers}
      daily={daily && today >= 1 ? { today, n: dailyLevel(daily, today).n } : null}
      onDaily={openDaily}
      onPlay={() => play(next, 'menu')}
      onLevels={() => setScreen({ name: 'levels' })}
      onRules={() => setScreen({ name: 'rules' })}
      onToggle={(option) => update((p) => ({ ...p, [option]: !p[option] }))}
      onReset={() => update((p) => ({ ...EMPTY_PROGRESS, autoMark: p.autoMark, music: p.music, sound: p.sound, tutorial: p.tutorial }))}
    />
  )
}
