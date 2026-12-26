import { useState, type ReactNode } from 'react'
import { APK_URL, currentApp, hideOffer, offerHidden } from '../android'
import dormido from '../assets/dormido.webp'
import inicio from '../assets/inicio.webp'
import { streak } from '../core/daily'
import type { LevelPack } from '../core/types'
import { labelOf, solved, totalStars, worldOf } from '../core/worlds'
import type { Progress } from '../storage'
import { Art, Button, Dialog, formatTime, ShareButton, Stars } from './common'
import { onlineText, useHome } from './Friends'
import { Icon, type IconName } from './Icon'
import { IconButton, Shell, Switches, type Option } from './Shell'

interface Props {
  progress: Progress
  pack: LevelPack
  /** El nivel que toca, o null si están todos superados. */
  next: number | null
  /** El reto de hoy, si se han podido cargar los retos. */
  daily: { today: number; n: number } | null
  onDaily: () => void
  onPlay: () => void
  onLevels: () => void
  onRules: () => void
  onMulti: () => void
  onSettings: () => void
}

interface RowProps {
  icon: IconName
  name: string
  text: string
  /** Hay alguien en línea. */
  live?: boolean
  side?: ReactNode
  onClick: () => void
}

function Row({ icon, name, text, live, side, onClick }: RowProps) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-2xl bg-panel px-4 py-2.5 text-left active:bg-panel-2">
      <Icon name={icon} className="h-8 w-8 text-sun" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-display text-lg font-bold leading-tight">{name}</span>{' '}
        <span className={`block truncate text-sm font-medium ${live ? 'text-[#8ff0a4]' : 'text-cream/70'}`}>{text}</span>
      </span>
      {side}
    </button>
  )
}

/** En la app, que hay versión nueva; en la web desde Android, que existe la app (se puede ocultar). */
function AppNotice({ onOpen }: { onOpen: () => void }) {
  const [hidden, setHidden] = useState(offerHidden)
  const state = currentApp()
  if (state === 'old') return <Row icon="gear" name="Hay una versión nueva" text="Toca para actualizar la app" live onClick={onOpen} />
  if (state !== 'web' || hidden) return null
  return (
    <div className="relative">
      <Row icon="cat" name="App para Android" text="Descárgala en tu móvil" onClick={onOpen} />
      <button
        type="button"
        aria-label="Ocultar"
        onClick={() => {
          hideOffer()
          setHidden(true)
        }}
        className="absolute inset-y-0 right-0 flex w-14 items-center justify-center text-cream/60"
      >
        <Icon name="close" className="h-5 w-5" />
      </button>
    </div>
  )
}

export function Menu({ progress, pack, next, daily, onDaily, onPlay, onLevels, onRules, onMulti, onSettings }: Props) {
  const online = onlineText(useHome().me?.friends ?? [])
  const ids = pack.worlds.flatMap((w) => w.levels)
  const total = ids.length
  const count = ids.filter((l) => solved(progress, l)).length
  const n = next === null ? 0 : pack.levels[next - 1].n
  const resuming = next !== null && progress.resumes[next] !== undefined
  const stars = totalStars(pack, progress)

  const result = daily ? progress.daily.results[daily.today] : undefined
  const run = daily ? streak(progress.daily.results, daily.today) : 0

  return (
    <Shell action={<IconButton icon="gear" label="Ajustes" onClick={onSettings} />}>
      <div className="-mx-5 flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2">
        <div className="relative mb-2 min-h-[150px] flex-1">
          <Art src={inicio} className="absolute inset-0 h-full w-full" />
        </div>
        {next === null ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-display text-lg font-bold text-sun">¡Has superado todos los niveles!</p>
        ) : (
          <Button variant="primary" className="shrink-0 !text-[22px]" onClick={onPlay}>
            {`${resuming ? 'Continuar' : 'Jugar'} ${labelOf(pack, next)}`}
          </Button>
        )}
        <p className="mt-2 text-center font-bold">{next === null ? 'Todos superados' : `${worldOf(pack, next).name} · ${n}×${n}`}</p>
        <div className="mx-auto mb-3 mt-1.5 h-1.5 w-2/3 shrink-0 overflow-hidden rounded-full bg-panel">
          <div className="h-full rounded-full bg-sun" style={{ width: `${(count / total) * 100}%` }} />
        </div>
        <div className="flex flex-col gap-2.5">
          <AppNotice onOpen={onSettings} />
          <Row
            icon="book"
            name="Álbum de gatos"
            text={`${count} de ${total} niveles`}
            onClick={onLevels}
            side={
              <span className="flex items-center gap-1 font-bold tabular-nums text-sun">
                <Icon name="star" className="h-4 w-4" /> {stars}
              </span>
            }
          />
          {daily && (
            <Row
              icon="calendar"
              name="Reto diario"
              text={result ? `Superado en ${formatTime(result.time)}` : `${progress.daily.resume?.level === daily.today ? 'A medias' : 'Hoy'} · ${daily.n}×${daily.n}`}
              onClick={onDaily}
              side={
                result ? (
                  <Stars count={result.stars} />
                ) : (
                  run > 0 && (
                    <span className="flex items-center gap-1 font-bold tabular-nums" role="img" aria-label={`Racha: ${run}`}>
                      <Icon name="flame" /> {run}
                    </span>
                  )
                )
              }
            />
          )}
          <Row icon="people" name="Multijugador" text={online ?? 'Con tus amigos o contra bots'} live={online !== null} onClick={onMulti} />
          <Row icon="help" name="Reglas" text="Cómo se juega, y el tutorial" onClick={onRules} />
        </div>
      </div>
    </Shell>
  )
}

/** Descargar la app de Android, o su versión nueva. En otros móviles, y si está al día, nada. */
function AndroidApp() {
  const state = currentApp()
  if (state === 'none' || state === 'current') return null
  const bridge = window.CatDokuAndroid
  const button = 'flex min-h-12 items-center justify-center rounded-2xl bg-sun px-4 text-center font-display text-lg font-bold text-ink'
  return (
    <section className="mt-7 shrink-0 rounded-2xl bg-panel p-4">
      <h2 className="font-display text-lg font-bold">{state === 'old' ? 'Hay una versión nueva de la app' : 'App para Android'}</h2>
      <p className="mb-3 mt-1 text-sm text-cream/80">
        {state === 'old'
          ? 'Instálala encima de la que tienes, sin desinstalarla: así conservas tu progreso.'
          : 'El mismo juego en su propia app. Los niveles empiezan de cero; lo del multijugador se puede pasar.'}
      </p>
      {!bridge ? (
        <a href={APK_URL} download className={button}>
          Descargar
        </a>
      ) : bridge.update ? (
        <button type="button" onClick={() => bridge.update?.()} className={`w-full ${button}`}>
          Descargar
        </button>
      ) : (
        // La app de prueba no sabe abrir el navegador, pero sí compartir
        <>
          <p className="mb-3 text-sm">
            Abre esta dirección en el navegador: <b className="select-text break-all text-sun">{APK_URL.replace('https://', '')}</b>. Con el botón la copias o te la mandas.
          </p>
          <ShareButton text={APK_URL} name="Compartir enlace" />
        </>
      )}
    </section>
  )
}

interface SettingsProps {
  progress: Progress
  onToggle: (option: Option) => void
  onReset: () => void
  onBack: () => void
}

export function Settings({ progress, onToggle, onReset, onBack }: SettingsProps) {
  const [confirm, setConfirm] = useState(false)
  const { completed, best, resumes, daily } = progress
  const hasProgress = completed > 0 || Object.keys(best).length > 0 || Object.keys(resumes).length > 0 || Object.keys(daily.results).length > 0 || daily.resume !== null
  return (
    <Shell title="Ajustes" back={onBack} action={<span />}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-5">
        <Switches progress={progress} onToggle={onToggle} />
        <Button variant="ghost" className="mt-7 shrink-0" disabled={!hasProgress} onClick={() => setConfirm(true)}>
          Borrar progreso
        </Button>
        <AndroidApp />
        <div className="flex min-h-[140px] flex-1 items-center">
          <Art src={dormido} />
        </div>
      </div>
      {confirm && (
        <Dialog title="¿Borrar todo el progreso?" tone="red">
          <p className="mb-5 text-cream/85">Se pierden los niveles superados, las estrellas, los récords, la racha del reto diario y las partidas a medias.</p>
          <div className="flex flex-col gap-3">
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
    </Shell>
  )
}
