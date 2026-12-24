import { createContext, useContext, type ReactNode } from 'react'
import dormido from '../assets/dormido.webp'
import type { Progress } from '../storage'
import { Art, Button, Switch } from './common'
import { Icon, type IconName } from './Icon'

/** El menú de la barra. Mientras está abierto tapa la pantalla, y la partida de un jugador se para. */
export const MenuContext = createContext<{ open: boolean; show: () => void }>({ open: false, show: () => {} })

export function IconButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sun active:bg-cream/10">
      <Icon name={icon} className="h-7 w-7" />
    </button>
  )
}

interface Props {
  /** Con título, la barra lleva la flecha de volver; sin él, la marca. */
  title?: string
  /** Etiqueta amarilla junto al título. */
  pill?: string
  back?: () => void
  backLabel?: string
  /** En vez del botón del menú. */
  action?: ReactNode
  /** Para los tableros: más ancho y con menos margen. */
  wide?: boolean
  children: ReactNode
}

/** La barra de arriba y el hueco de cada pantalla. */
export function Shell({ title, pill, back, backLabel = 'Volver', action, wide = false, children }: Props) {
  const { show } = useContext(MenuContext)
  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 bg-bar pt-[env(safe-area-inset-top)]">
        <div className={`mx-auto flex h-14 items-center gap-1 ${wide ? 'max-w-lg' : 'max-w-md'} pl-2 pr-1.5`}>
          {back && <IconButton icon="back" label={backLabel} onClick={back} />}
          {title ? (
            <h1 className="min-w-0 flex-1 truncate text-[min(22px,5.8vw)] font-extrabold">{title}</h1>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2 pl-2 font-display text-[22px] font-extrabold">
              <Icon name="cat" className="h-9 w-9 text-sun" />
              CatDoku
            </div>
          )}
          {pill && <span className="whitespace-nowrap rounded-xl bg-sun px-2.5 py-1 text-[13px] font-bold text-ink">{pill}</span>}
          {action ?? <IconButton icon="menu" label="Menú" onClick={show} />}
        </div>
      </header>
      <main className={`mx-auto flex min-h-0 w-full flex-1 flex-col ${wide ? 'max-w-lg px-3' : 'max-w-md px-5'} pb-[max(16px,env(safe-area-inset-bottom))]`}>
        {children}
      </main>
    </div>
  )
}

export type Option = 'autoMark' | 'music' | 'sound'
const OPTIONS: [Option, string, string?][] = [
  ['autoMark', 'Auto marcado', 'Tacha lo que descarta cada gato'],
  ['music', 'Música'],
  ['sound', 'Sonidos'],
]

export function Switches({ progress, onToggle }: { progress: Progress; onToggle: (option: Option) => void }) {
  return (
    <div className="space-y-3">
      {OPTIONS.map(([option, name, text]) => (
        <Switch key={option} on={progress[option]} onChange={() => onToggle(option)}>
          {name}
          {text && <span className="block font-sans text-sm font-medium text-cream/70">{text}</span>}
        </Switch>
      ))}
    </div>
  )
}

interface SheetProps {
  progress: Progress
  onToggle: (option: Option) => void
  note?: string
  onClose: () => void
  /** Sin él, se sale con los botones de la propia pantalla. */
  onHome?: () => void
}

/** El menú que abre la barra en cualquier pantalla. */
export function MenuSheet({ progress, onToggle, note, onClose, onHome }: SheetProps) {
  return (
    <div role="dialog" aria-label="Menú" className="fixed inset-0 z-[25] bg-ink">
      <Shell title="Menú" back={onClose} backLabel="Cerrar el menú" action={<span />}>
        <div className="min-h-0 flex-1 overflow-y-auto pt-5">
          {note && <p className="mb-4 text-center text-lg font-medium text-cream/85">{note}</p>}
          <Switches progress={progress} onToggle={onToggle} />
          <Art src={dormido} className="mt-8 max-h-[26dvh] [@media(max-height:720px)]:hidden" />
        </div>
        <div className="flex flex-col gap-3 pt-4">
          <Button variant="primary" onClick={onClose}>
            Seguir
          </Button>
          {onHome && (
            <Button variant="ghost" onClick={onHome}>
              Volver al inicio
            </Button>
          )}
        </div>
      </Shell>
    </div>
  )
}
