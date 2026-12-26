import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { setAudioOptions, useAudioUnlock, useMusic } from './audio/player'
import { dailyLevel, dayNumber, type DailyPack } from './core/daily'
import type { LevelPack } from './core/types'
import { labelOf, nextLevel, worldOf, worldsOf } from './core/worlds'
import { parseCode } from './net/protocol'
import { home } from './net/home'
import { openSeat } from './net/saved'
import { EMPTY_PROGRESS, loadProgress, saveProgress, type Progress } from './storage'
import { DailyDone, DailyGame, DailyIntro } from './ui/Daily'
import { InviteBanner } from './ui/Friends'
import { LevelGame } from './ui/LevelGame'
import { Album, WorldPage } from './ui/Levels'
import { Menu, Settings } from './ui/Menu'
import { Multi } from './ui/Multi'
import { Rules } from './ui/Rules'
import { MenuContext, MenuSheet, type Option } from './ui/Shell'
import { Tutorial } from './ui/Tutorial'
import { useAppUpdate } from './update'

type Home = 'menu' | 'world'
type Screen =
  | { name: 'menu' }
  | { name: 'levels' }
  | { name: 'world'; world: number }
  | { name: 'daily' }
  | { name: 'dailyGame'; day: number }
  | { name: 'rules' }
  | { name: 'settings' }
  | { name: 'tutorial' }
  | { name: 'multi'; invite: string | null; run: number }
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

/** La sala a la que lleva el enlace (#sala=K7PQM). Se quita de la dirección al leerla. */
function takeInvite(): string | null {
  const code = parseCode(/^#sala=(.+)$/.exec(location.hash)?.[1])
  if (code) history.replaceState(null, '', location.pathname + location.search)
  return code
}

const invited = takeInvite()

function firstScreen(tutorial: boolean): Screen {
  // Con amigos esperando no se empieza por el tutorial
  if (invited || openSeat()) return { name: 'multi', invite: invited, run: 0 }
  return { name: tutorial ? 'menu' : 'tutorial' }
}

export default function App() {
  useEffect(() => home.run(), [])
  return (
    <>
      <Screens />
      <InviteBanner />
    </>
  )
}

function Screens() {
  const [pack, setPack] = useState<LevelPack | null>(null)
  const [daily, setDaily] = useState<DailyPack | null>(null)
  const [error, setError] = useState(false)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [screen, setScreen] = useState<Screen>(() => firstScreen(progress.tutorial))
  const [open, setOpen] = useState(false)
  const now = useNow()
  useAudioUnlock()
  useAppUpdate(screen.name === 'menu' && !open)
  useEffect(() => setAudioOptions(progress.music, progress.sound), [progress.music, progress.sound])
  useMusic(!['game', 'dailyGame', 'tutorial', 'multi'].includes(screen.name))

  // Un enlace de invitación con la app ya abierta
  useEffect(() => {
    const onHash = () => {
      const invite = takeInvite()
      if (invite) setScreen({ name: 'multi', invite, run: Date.now() })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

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

  const toggle = (option: Option) => update((p) => ({ ...p, [option]: !p[option] }))
  const bar = useMemo(() => ({ open, show: () => setOpen(true) }), [open])

  if (error) return <p className="p-8 text-center">No se han podido cargar los niveles.</p>
  if (!pack) return <p className="p-8 text-center text-cream/70">Cargando…</p>

  const rules = { lives: pack.lives, hintCostSeconds: pack.hintCostSeconds }
  const menu = () => setScreen({ name: 'menu' })
  const today = daily ? dayNumber(daily.start, now) : 0
  const play = (level: number, from: Home) => setScreen({ name: 'game', level, run: Date.now(), from })

  const next = nextLevel(pack, progress)
  const openDaily = () => setScreen({ name: 'daily' })

  const content = () => {
  if (screen.name === 'tutorial') {
    const leave = (go: () => void) => () => {
      update((p) => (p.tutorial ? p : { ...p, tutorial: true }))
      go()
    }
    return (
      <Tutorial
        playLabel={next === null ? 'Ir al inicio' : `${progress.resumes[next] ? 'Continuar' : 'Jugar'} ${labelOf(pack, next)}`}
        onPlay={leave(() => (next === null ? menu() : play(next, 'menu')))}
        onDaily={daily && today >= 1 ? leave(openDaily) : undefined}
        onExit={leave(menu)}
      />
    )
  }
  if (screen.name === 'multi')
    return <Multi key={screen.run} invite={screen.invite} autoMark={progress.autoMark} onBack={menu} />
  if (screen.name === 'rules') return <Rules pack={pack} onTutorial={() => setScreen({ name: 'tutorial' })} onBack={menu} />
  if (screen.name === 'dailyGame' && daily)
    return (
      <DailyGame
        key={screen.day}
        pack={daily}
        day={screen.day}
        limits={pack.limits}
        rules={rules}
        progress={progress}
        onUpdate={update}
        onBack={menu}
      />
    )
  if (screen.name === 'daily' && daily)
    return progress.daily.results[today] ? (
      <DailyDone pack={daily} now={now} today={today} progress={progress} onBack={menu} />
    ) : (
      <DailyIntro pack={daily} today={today} progress={progress} onPlay={() => setScreen({ name: 'dailyGame', day: today })} onBack={menu} />
    )
  if (screen.name === 'settings')
    return (
      <Settings
        progress={progress}
        onToggle={toggle}
        onReset={() => update((p) => ({ ...EMPTY_PROGRESS, autoMark: p.autoMark, music: p.music, sound: p.sound, tutorial: p.tutorial }))}
        onBack={menu}
      />
    )
  if (screen.name === 'levels')
    return (
      <Album pack={pack} progress={progress} onOpen={(world) => setScreen({ name: 'world', world })} onBack={menu} />
    )
  if (screen.name === 'world')
    return (
      <WorldPage
        key={screen.world}
        pack={pack}
        world={worldsOf(pack).find((w) => w.number === screen.world)!}
        progress={progress}
        onPlay={(level) => play(level, 'world')}
        onBack={() => setScreen({ name: 'levels' })}
      />
    )
  if (screen.name === 'game') {
    const back = () => setScreen(screen.from === 'menu' ? { name: 'menu' } : { name: 'world', world: worldOf(pack, screen.level).number })
    return (
      <LevelGame
        key={screen.run}
        pack={pack}
        number={screen.level}
        rules={rules}
        progress={progress}
        onUpdate={update}
        onNext={(level) => (level === null ? menu() : play(level, screen.from))}
        onBack={back}
        backLabel={screen.from === 'world' ? 'Volver al mundo' : 'Volver al inicio'}
      />
    )
  }
  return (
    <Menu
      progress={progress}
      pack={pack}
      next={next}
      daily={daily && today >= 1 ? { today, n: dailyLevel(daily, today).n } : null}
      onDaily={openDaily}
      onPlay={() => next !== null && play(next, 'menu')}
      onLevels={() => setScreen({ name: 'levels' })}
      onRules={() => setScreen({ name: 'rules' })}
      onMulti={() => setScreen({ name: 'multi', invite: null, run: Date.now() })}
      onSettings={() => setScreen({ name: 'settings' })}
    />
  )
  }

  const playing = screen.name === 'game' || screen.name === 'dailyGame'
  return (
    <MenuContext value={bar}>
      {content()}
      {open && (
        <MenuSheet
          progress={progress}
          onToggle={toggle}
          note={playing ? 'La partida está en pausa' : screen.name === 'multi' ? 'En multijugador el reloj no se para' : undefined}
          onClose={() => setOpen(false)}
          onHome={
            screen.name === 'multi' || screen.name === 'tutorial'
              ? undefined
              : () => {
                  setOpen(false)
                  menu()
                }
          }
        />
      )}
    </MenuContext>
  )
}
