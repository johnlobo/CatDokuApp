import type { ReactNode } from 'react'

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const ICONS = {
  back: <path {...line} d="M20 12 H4 M10.5 5.5 L4 12 L10.5 18.5" />,
  menu: <path {...line} strokeWidth="2.6" d="M3.5 6 H20.5 M3.5 12 H20.5 M3.5 18 H20.5" />,
  gear: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M10 1.8 H14 L14.6 4.8 L16.6 5.6 L19.1 3.9 L21.9 6.8 L20.2 9.3 L21 11.2 V12.8 L20.2 14.7 L21.9 17.2 L19.1 20.1 L16.6 18.4 L14.6 19.2 L14 22.2 H10 L9.4 19.2 L7.4 18.4 L4.9 20.1 L2.1 17.2 L3.8 14.7 L3 12.8 V11.2 L3.8 9.3 L2.1 6.8 L4.9 3.9 L7.4 5.6 L9.4 4.8 Z M12 8.4 A3.6 3.6 0 1 0 12 15.6 A3.6 3.6 0 1 0 12 8.4 Z"
    />
  ),
  book: <path {...line} d="M12 6.2 C9.5 4.4 6 4 2.5 4.6 V18.6 C6 18 9.5 18.4 12 20.2 C14.5 18.4 18 18 21.5 18.6 V4.6 C18 4 14.5 4.4 12 6.2 Z M12 6.2 V20" />,
  calendar: (
    <>
      <path {...line} d="M5 4.5 H19 A2 2 0 0 1 21 6.5 V19 A2 2 0 0 1 19 21 H5 A2 2 0 0 1 3 19 V6.5 A2 2 0 0 1 5 4.5 Z M3 9.5 H21 M8 2.5 V6 M16 2.5 V6" />
      <path {...line} strokeWidth="2.6" d="M8 13.3 H8.01 M12 13.3 H12.01 M16 13.3 H16.01 M8 17.2 H8.01 M12 17.2 H12.01 M16 17.2 H16.01" />
    </>
  ),
  people: (
    <path {...line} d="M9 11.5 A4 4 0 1 0 9 3.5 A4 4 0 1 0 9 11.5 Z M1.8 20.5 C1.8 16.5 4.5 14.6 9 14.6 C13.5 14.6 16.2 16.5 16.2 20.5 Z M16.4 12 A3 3 0 1 0 15.4 6.2 M18 14.8 C20.6 15.2 22.2 17 22.2 20 H19.4" />
  ),
  help: (
    <>
      <circle {...line} cx="12" cy="12" r="9.6" />
      <path {...line} d="M9.2 9.4 C9.2 5.8 14.9 6 14.8 9.4 C14.7 11.6 12 11.6 12 14 M12 17.4 H12.01" />
    </>
  ),
  clock: (
    <>
      <circle {...line} cx="12" cy="12" r="9.4" />
      <path {...line} d="M12 6.8 V12 H16" />
    </>
  ),
  undo: <path {...line} strokeWidth="2.4" d="M8 4 L3.5 8.5 L8 13 M4 8.5 H15 A5.3 5.3 0 0 1 15 19.1 H9.5" />,
  bulb: <path {...line} d="M9 17.5 C9 14.5 5.8 13.4 5.8 9 A6.2 6.2 0 0 1 18.2 9 C18.2 13.4 15 14.5 15 17.5 Z M9.6 21.2 H14.4" />,
  skip: <path {...line} strokeWidth="2.4" d="M5 5 L13 12 L5 19 Z M18 5 V19" />,
  check: <path {...line} strokeWidth="3" d="M5 12.5 L10 17.5 L19 7" />,
  close: <path {...line} strokeWidth="2.6" d="M6 6 L18 18 M18 6 L6 18" />,
  lock: <path {...line} d="M6 11 H18 A1.5 1.5 0 0 1 19.5 12.5 V19 A1.5 1.5 0 0 1 18 20.5 H6 A1.5 1.5 0 0 1 4.5 19 V12.5 A1.5 1.5 0 0 1 6 11 Z M8 11 V8 A4 4 0 0 1 16 8 V11" />,
  swap: <path {...line} d="M4 8.5 H19 M15.5 5 L19 8.5 L15.5 12 M20 15.5 H5 M8.5 12 L5 15.5 L8.5 19" />,
  bot: (
    <>
      <path fill="currentColor" d="M11 1.5 H13 V5 H17.5 A3 3 0 0 1 20.5 8 V17 A3 3 0 0 1 17.5 20 H6.5 A3 3 0 0 1 3.5 17 V8 A3 3 0 0 1 6.5 5 H11 Z M1 10 H2.5 V15 H1 Z M21.5 10 H23 V15 H21.5 Z" />
      <path fill="none" stroke="#3b0937" strokeWidth="2.4" strokeLinecap="round" d="M9 10.5 H9.01 M15 10.5 H15.01 M8.5 15.5 H15.5" />
    </>
  ),
  medal: (
    <>
      <path fill="#ff7f86" d="M6 1.5 H11 L13.5 9 H9 Z M18 1.5 H13 L10.5 9 H15 Z" />
      <circle cx="12" cy="15.2" r="7.3" fill="#fed63b" stroke="#b9770e" strokeWidth="1.5" />
      <path fill="#b9770e" d="M12 10.8 L13.3 13.7 L16.4 14 L14.1 16.1 L14.7 19.2 L12 17.6 L9.3 19.2 L9.9 16.1 L7.6 14 L10.7 13.7 Z" />
    </>
  ),
  crown: <path fill="currentColor" d="M3 18.5 L1.8 7.2 L7.6 11.4 L12 4.2 L16.4 11.4 L22.2 7.2 L21 18.5 Z" />,
  star: <path fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M12 2.6 L14.9 8.7 L21.6 9.6 L16.7 14.2 L17.9 20.8 L12 17.6 L6.1 20.8 L7.3 14.2 L2.4 9.6 L9.1 8.7 Z" />,
  heart: <path fill="currentColor" d="M12 21 C4.5 15.6 2 12 2 8.4 C2 5.2 4.4 3 7.2 3 C9.2 3 11 4 12 5.9 C13 4 14.8 3 16.8 3 C19.6 3 22 5.2 22 8.4 C22 12 19.5 15.6 12 21 Z" />,
  heartEmpty: <path {...line} strokeWidth="1.8" d="M12 20 C4.9 14.9 3 11.8 3 8.5 C3 5.8 5 4 7.3 4 C9.4 4 11 5.2 12 7.2 C13 5.2 14.6 4 16.7 4 C19 4 21 5.8 21 8.5 C21 11.8 19.1 14.9 12 20 Z" />,
  flame: (
    <>
      <path fill="#fb9a2c" d="M12.5 1.5 C13.5 5.5 19.8 9 19.8 15 A7.8 7.8 0 0 1 4.2 15 C4.2 11.8 5.8 9.8 7.2 8.4 C7.4 10 8 11 9 11.6 C8.6 7.6 10.2 3.8 12.5 1.5 Z" />
      <path fill="#fee35f" d="M12.4 11 C13 13.2 15.8 14.6 15.8 17.8 A3.8 3.8 0 0 1 8.2 17.8 C8.2 15.8 9.4 14.8 10.2 13.8 C10.6 14.6 11 14.9 11.5 15 C11.3 13.6 11.6 12.2 12.4 11 Z" />
    </>
  ),
  cat: (
    <>
      <path {...line} strokeWidth="1.9" d="M4 11 C3.6 7.5 4 5 4.7 3.4 C6.4 4 8 5.2 9 6.7 C11 6.2 13 6.2 15 6.7 C16 5.2 17.6 4 19.3 3.4 C20 5 20.4 7.5 20 11 C22.6 15.5 19.2 20.6 12 20.6 C4.8 20.6 1.4 15.5 4 11 Z" />
      <path {...line} strokeWidth="1.6" d="M8.6 12.3 V12.5 M15.4 12.3 V12.5 M12 14.4 V15.2 M10.4 16.2 Q11.4 16.8 12 15.4 Q12.6 16.8 13.6 16.2 M2.4 13.6 L5 14 M2.8 17 L5.2 16 M21.6 13.6 L19 14 M21.2 17 L18.8 16" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof ICONS

export function Icon({ name, className = 'h-6 w-6' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden>
      {ICONS[name]}
    </svg>
  )
}

/** Dos huellas dentro de una señal de prohibido: los gatos no se tocan. */
export function NoTouch({ className }: { className?: string }) {
  const paw = (
    <>
      <path fill="#fef1de" d="M-13 -4 A5 5 0 0 1 -5 -10 A5 5 0 0 1 5 -10 A5 5 0 0 1 13 -4 C16 6 9 13 0 12 C-9 13 -16 6 -13 -4 Z" />
      <path fill="#f58ba0" d="M0 0 C4 0 8 4 6.5 7.5 C5 10 2 8 0 8 C-2 8 -5 10 -6.5 7.5 C-8 4 -4 0 0 0 Z M-8.6 -1.6 h.01 M-3.4 -6 h.01 M3.4 -6 h.01 M8.6 -1.6 h.01" stroke="#f58ba0" strokeWidth="4.4" strokeLinecap="round" />
    </>
  )
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g transform="translate(32 41) rotate(-14)">{paw}</g>
      <g transform="translate(68 61) rotate(-14)">{paw}</g>
      <path d="M17 83 L83 17" stroke="#3b0937" strokeWidth="11" />
      <circle cx="50" cy="50" r="46" fill="none" stroke="#fed63b" strokeWidth="5" />
      <path d="M17.5 82.5 L82.5 17.5" stroke="#fed63b" strokeWidth="5" />
    </svg>
  )
}

/** Los rayos amarillos a los lados de un título o de un dibujo. */
export function Rays({ flip = false, className }: { flip?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 40 50" className={className} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden>
      <path d="M22 4 L34 19 M6 21 L23 30 M4 44 L22 42" stroke="#fed63b" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  )
}
