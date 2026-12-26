import type { LevelPack } from '../core/types'
import { hasGold, isOpen, playable, solved, starsOf, totalStars, worldsOf, type World } from '../core/worlds'
import type { Progress } from '../storage'
import { Cat } from './Cat'
import { formatTime, Stars } from './common'
import { Icon } from './Icon'
import { WORLD_LOOKS } from './palette'
import { Shell } from './Shell'

interface AlbumProps {
  pack: LevelPack
  progress: Progress
  onOpen: (world: number) => void
  onBack: () => void
}

/** El álbum: los mundos, con lo que lleva cada uno. */
export function Album({ pack, progress, onOpen, onBack }: AlbumProps) {
  const total = totalStars(pack, progress)
  return (
    <Shell title="Álbum de gatos" back={onBack}>
      <p className="flex items-center justify-center gap-1.5 py-3 font-bold tabular-nums">
        <Icon name="star" className="h-5 w-5 text-sun" /> {total} estrellas
      </p>
      <div className="-mx-2 min-h-0 flex-1 space-y-2.5 overflow-y-auto rounded-3xl">
        {worldsOf(pack).map((world) => {
          const { number, name, levels } = world
          const { paper, fur } = WORLD_LOOKS[number]
          const done = levels.filter((l) => solved(progress, l)).length
          const golds = levels.filter((l) => hasGold(progress, pack.levels[l - 1])).length
          const open = isOpen(pack, progress, world)
          // Cerrado, se entra igual si hay algo que repetir o seguir
          const enter = playable(pack, progress, world).size > 0
          const stars = levels.reduce((sum, l) => sum + starsOf(progress, l), 0)
          return (
            <button
              key={number}
              type="button"
              disabled={!enter}
              onClick={() => onOpen(number)}
              className="flex w-full items-center gap-3 rounded-3xl bg-panel p-2.5 text-left active:bg-panel-2"
            >
              <span className={`flex h-16 w-[72px] shrink-0 items-center justify-center rounded-2xl ${open ? '' : 'opacity-40 grayscale'}`} style={{ background: paper }}>
                <Cat className="h-11 w-14" fur={fur} closed={!open} />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className={`block truncate font-display text-lg font-extrabold ${open ? '' : 'text-cream/65'}`}>
                  {number ? `${number}. ${name}` : name}
                </span>
                {open ? (
                  <>
                    <span className="mt-1 flex items-center gap-3 text-sm font-bold tabular-nums text-cream/85">
                      <span>
                        {done} / {levels.length}
                      </span>
                      <span className="flex items-center gap-1">
                        <Icon name="star" className="h-4 w-4 text-sun" /> {stars}
                      </span>
                      {golds > 0 && (
                        <span className="flex items-center gap-1">
                          <Icon name="medal" className="h-4 w-4" /> {golds}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-ink">
                      <span className="block h-full rounded-full bg-sun" style={{ width: `${(done / levels.length) * 100}%` }} />
                    </span>
                  </>
                ) : (
                  <span className="mt-1 block text-sm font-medium text-cream/75">
                    {number === 0 && 'Opcional. '}Te faltan {world.stars - total} estrellas{done > 0 && ` · ${done} ya superados`}
                  </span>
                )}
              </span>
              <Icon name={open ? 'back' : 'lock'} className={`mr-1 h-6 w-6 ${open ? 'rotate-180 text-sun' : 'text-cream/50'}`} />
            </button>
          )
        })}
      </div>
    </Shell>
  )
}

interface WorldProps {
  pack: LevelPack
  world: World
  progress: Progress
  onPlay: (level: number) => void
  onBack: () => void
}

/** Un mundo: cada nivel superado es un cromo con su gato. */
export function WorldPage({ pack, world, progress, onPlay, onBack }: WorldProps) {
  const { paper, fur } = WORLD_LOOKS[world.number]
  const can = playable(pack, progress, world)
  const open = isOpen(pack, progress, world)
  return (
    <Shell title={world.number ? `${world.number}. ${world.name}` : world.name} back={onBack}>
      <p className="text-balance py-3 text-center text-[15px] font-medium leading-snug text-cream/85">
        {!open
          ? 'Aún está cerrado, pero puedes repetir los que ya tienes.'
          : world.number
            ? 'Hay tres niveles abiertos: si uno se te atasca, prueba otro.'
            : 'Los 11×11 de la versión anterior. Son un extra: no hacen falta para terminar.'}
      </p>
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto rounded-3xl bg-panel p-3">
        <div className="grid grid-cols-4 gap-2">
          {world.levels.map((l, k) => {
            const { n } = pack.levels[l - 1]
            const done = solved(progress, l)
            const locked = !can.has(l)
            const boss = world.number > 0 && k === world.levels.length - 1
            const best = progress.best[l]
            return (
              <button
                key={l}
                type="button"
                disabled={locked}
                onClick={() => onPlay(l)}
                aria-label={locked ? `Nivel ${k + 1}, bloqueado` : undefined}
                style={done ? { background: paper } : undefined}
                className={`relative flex h-[104px] flex-col items-center justify-center rounded-xl leading-tight ${
                  done ? 'text-ink active:brightness-95' : locked ? 'bg-ink/45 text-cream/45' : 'bg-ink text-cream ring-[3px] ring-inset ring-sun'
                }`}
              >
                {boss && <Icon name="crown" className={`absolute left-1.5 top-1.5 h-4 w-4 ${done ? 'text-ink' : locked ? '' : 'text-sun'}`} />}
                {hasGold(progress, pack.levels[l - 1]) && (
                  <span role="img" aria-label="Medalla de oro" className="absolute right-1 top-1">
                    <Icon name="medal" className="h-5 w-5" />
                  </span>
                )}
                <span className={`font-display font-extrabold tabular-nums ${done ? 'text-sm leading-tight' : 'text-xl'}`}>{k + 1}</span>
                {done && <Cat className="h-8 w-10" fur={fur} />}
                {done && <Stars count={starsOf(progress, l)} size="h-3 w-3" className="mt-0.5 rounded-full bg-ink px-1.5 py-[3px]" />}
                {locked && <Icon name="lock" className="h-4 w-4" />}
                <span className="mt-0.5 text-[11px] font-bold tabular-nums">
                  {n}×{n}
                  {done && best !== undefined && !progress.resumes[l] && ` · ${formatTime(best)}`}
                </span>
                {progress.resumes[l] && <span className={`text-[11px] font-bold ${done ? '' : 'text-sun'}`}>a medias</span>}
              </button>
            )
          })}
        </div>
      </div>
    </Shell>
  )
}
