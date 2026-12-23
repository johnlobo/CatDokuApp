import { useState, type ReactNode } from 'react'

export function formatTime(seconds: number): string {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-cpc-yellow text-ink shadow-[0_4px_0_#b38f00] active:translate-y-[2px] active:shadow-[0_2px_0_#b38f00]',
  secondary: 'bg-panel-2 text-white shadow-[0_4px_0_#151222] active:translate-y-[2px] active:shadow-[0_2px_0_#151222]',
  ghost: 'bg-transparent text-white/80 ring-1 ring-white/15 active:bg-white/5',
  danger: 'bg-[#c0262d] text-white shadow-[0_4px_0_#6e0d12] active:translate-y-[2px] active:shadow-[0_2px_0_#6e0d12]',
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
      className={`rounded-2xl px-5 py-3.5 text-lg font-bold transition-transform disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

/** Las estrellas de un nivel, de 0 a 3. */
export function Stars({ count, className = '' }: { count: number; className?: string }) {
  return (
    <span className={`whitespace-nowrap ${className}`} role="img" aria-label={`${count} de 3 estrellas`}>
      {[1, 2, 3].map((k) => (
        <span key={k} className={k <= count ? 'text-cpc-yellow' : 'text-white/20'}>
          ★
        </span>
      ))}
    </span>
  )
}

/** Ventana sobre la pantalla (nivel superado, sin vidas, tiempo agotado...). */
export function Dialog({ title, children, tone = 'yellow' }: { title: string; children: ReactNode; tone?: 'yellow' | 'red' }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-6 backdrop-blur-[2px]">
      <div className="fade-up w-full max-w-sm rounded-3xl bg-panel p-6 text-center shadow-2xl ring-1 ring-white/10">
        <h2 className={`mb-3 text-2xl font-extrabold ${tone === 'red' ? 'text-[#ff5a5f]' : 'text-cpc-yellow'}`}>{title}</h2>
        {children}
      </div>
    </div>
  )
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
