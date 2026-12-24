import { useState, type ReactNode } from 'react'
import { Icon, Rays } from './Icon'

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-sun text-ink active:bg-[#f0c21f]',
  secondary: 'bg-panel-2 text-cream active:bg-panel',
  ghost: 'text-cream ring-2 ring-inset ring-sun active:bg-cream/10',
  danger: 'bg-danger text-white active:bg-[#a32431]',
}

export function Button({
  children,
  onClick,
  variant = 'secondary',
  className = '',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: Variant
  className?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-2xl px-5 py-3.5 font-display text-lg font-extrabold leading-tight transition-transform active:scale-[0.98] disabled:opacity-45 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

/** Las estrellas de un nivel, de 0 a 3. El tamaño de cada una lo da `size`. */
export function Stars({ count, size = 'h-4 w-4', className = '' }: { count: number; size?: string; className?: string }) {
  return (
    <span className={`inline-flex justify-center gap-[0.15em] align-middle ${className}`} role="img" aria-label={`${count} de 3 estrellas`}>
      {[1, 2, 3].map((k) => (
        <Icon key={k} name="star" className={`${size} ${k <= count ? 'text-sun' : 'text-cream/20'}`} />
      ))}
    </span>
  )
}

/** Un ajuste que se enciende y se apaga. */
export function Switch({ on, onChange, children }: { on: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-panel px-5 py-4 text-left font-display text-lg font-bold leading-tight"
    >
      <span className="min-w-0">{children}</span>
      <span aria-hidden className={`flex h-8 w-[60px] shrink-0 items-center rounded-full p-1 transition-colors ${on ? 'bg-sun' : 'bg-cream/30'}`}>
        <span className={`h-6 w-6 rounded-full bg-cream shadow transition-transform ${on ? 'translate-x-7' : ''}`} />
      </span>
    </button>
  )
}

/** Un título entre rayos. */
export function RayTitle({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2">
      <Rays className="h-10 w-8 shrink-0" />
      <h1 className="text-balance text-center text-[28px] font-extrabold leading-tight">{children}</h1>
      <Rays flip className="h-10 w-8 shrink-0" />
    </div>
  )
}

/** Ventana sobre la pantalla, para avisos y confirmaciones. */
export function Dialog({ title, children, tone = 'yellow' }: { title: string; children: ReactNode; tone?: 'yellow' | 'red' }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#1c031a]/70 p-6 backdrop-blur-[2px]">
      <div role="alertdialog" aria-label={title} className="fade-up w-full max-w-sm rounded-3xl bg-ink p-6 text-center shadow-2xl ring-2 ring-line/60">
        <h2 className={`mb-3 text-2xl font-extrabold ${tone === 'red' ? 'text-alert' : 'text-sun'}`}>{title}</h2>
        {children}
      </div>
    </div>
  )
}

interface EndProps {
  title: string
  subtitle?: string
  art: ReactNode
  children?: ReactNode
  footer: ReactNode
}

/** Final de una partida, a pantalla completa: dibujo, resultado y botones. */
export function EndScreen({ title, subtitle, art, children, footer }: EndProps) {
  return (
    <div role="dialog" aria-label={title} className="fixed inset-0 z-20 overflow-y-auto bg-ink">
      <div className="fade-up mx-auto flex min-h-full max-w-md flex-col px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
        <RayTitle>{title}</RayTitle>
        {subtitle && <p className="mt-1 text-center text-lg font-medium text-cream/85">{subtitle}</p>}
        <div className="flex flex-1 flex-col items-center justify-center gap-4 py-4 text-center">
          {art}
          {children}
        </div>
        <div className="flex flex-col gap-3">{footer}</div>
      </div>
    </div>
  )
}

/** Una ilustración: decorativa, y sin pasar de la altura que le toca. */
export function Art({ src, className = 'max-h-[32dvh]' }: { src: string; className?: string }) {
  return <img src={src} alt="" draggable={false} className={`pointer-events-none mx-auto max-w-full object-contain ${className}`} />
}

/** Abre el menú de compartir del móvil; donde no lo hay, copia el texto. */
export function ShareButton({ text, name = 'Compartir' }: { text: string; name?: string }) {
  const [label, setLabel] = useState(name)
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
    window.setTimeout(() => setLabel(name), 2000)
  }
  return (
    <Button variant="primary" onClick={() => void share()}>
      {label}
    </Button>
  )
}
