import { useCallback, useEffect, useState } from 'react'
import type { LevelPack } from './core/types'
import { EMPTY_PROGRESS, loadProgress, saveProgress, type Progress } from './storage'
import { Game } from './ui/Game'
import { Levels } from './ui/Levels'
import { Menu } from './ui/Menu'
import { Rules } from './ui/Rules'

type Home = 'menu' | 'levels'
type Screen = { name: Home } | { name: 'rules' } | { name: 'game'; level: number; run: number; from: Home }

export default function App() {
  const [pack, setPack] = useState<LevelPack | null>(null)
  const [error, setError] = useState(false)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [screen, setScreen] = useState<Screen>({ name: 'menu' })

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}levels.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setPack)
      .catch(() => setError(true))
  }, [])

  const update = useCallback((p: Progress) => {
    setProgress(p)
    saveProgress(p)
  }, [])

  if (error) return <p className="p-8 text-center">No se han podido cargar los niveles.</p>
  if (!pack) return <p className="p-8 text-center text-white/60">Cargando…</p>

  const total = pack.levels.length
  const play = (level: number, from: Home) => setScreen({ name: 'game', level, run: Date.now(), from })

  if (screen.name === 'rules') return <Rules pack={pack} onBack={() => setScreen({ name: 'menu' })} />
  if (screen.name === 'levels')
    return (
      <Levels
        pack={pack}
        progress={progress}
        onPlay={(level) => play(level, 'levels')}
        onBack={() => setScreen({ name: 'menu' })}
      />
    )
  if (screen.name === 'game') {
    const level = pack.levels[screen.level - 1]
    const tier = pack.tiers.find((t) => t.tier === level.tier)!
    return (
      <Game
        key={screen.run}
        level={level}
        tier={tier}
        total={total}
        rules={{ lives: pack.lives, hintCostSeconds: pack.hintCostSeconds }}
        progress={progress}
        onProgress={update}
        onNext={() => (screen.level >= total ? setScreen({ name: 'menu' }) : play(screen.level + 1, screen.from))}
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
      onPlay={() => play(Math.min(progress.completed + 1, total), 'menu')}
      onLevels={() => setScreen({ name: 'levels' })}
      onRules={() => setScreen({ name: 'rules' })}
      onToggleAutoMark={() => update({ ...progress, autoMark: !progress.autoMark })}
      onReset={() => update({ ...EMPTY_PROGRESS, autoMark: progress.autoMark })}
    />
  )
}
