import { FUR } from './palette'

interface Props {
  /** Color del pelo (por defecto, naranja). */
  fur?: string
  /** Ojos dormidos, en vez de sonrientes. */
  closed?: boolean
  className?: string
}

const LINE = '#3b0937'
const HEAD =
  'M10 36 C10 24 12 12 15 6.5 C17 3 20 3 23 5.5 C28 9.5 32 14 35 18.5 C45 16 55 16 65 18.5 C68 14 72 9.5 77 5.5 C80 3 83 3 85 6.5 C88 12 90 24 90 36 C94 43 95.5 51 94 57 C91 73 71 81 50 81 C29 81 9 73 6 57 C4.5 51 6 43 10 36 Z'

/** La cara del gato, en vectorial: vale para cualquier tamaño y color de pelo. */
export function Cat({ fur = FUR.orange, closed = false, className }: Props) {
  return (
    <svg viewBox="-5 0 110 85" className={className} aria-hidden>
      <path d="M-1 52 L12 54 M1 66 L12 62.5 M101 52 L88 54 M99 66 L88 62.5" stroke={LINE} strokeWidth="4.5" strokeLinecap="round" />
      <path d={HEAD} fill={fur} />
      <path d="M39.5 19 L41.5 28 M50 18 L50 30 M60.5 19 L58.5 28" stroke={LINE} strokeOpacity="0.24" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M16.5 30 C15.5 22 16.5 14 19 11 C24 14 28 18 31 22.5 C25 24 20 27 16.5 30 Z M83.5 30 C84.5 22 83.5 14 81 11 C76 14 72 18 69 22.5 C75 24 80 27 83.5 30 Z" fill="#fdab98" />
      <path
        d="M50 32 C47 41 43 48 35 52 C30 55 29 56 26 60 C19 62 13 65 10 68 C19 77 35 80 50 80 C65 80 81 77 90 68 C87 65 81 62 74 60 C71 56 70 55 65 52 C57 48 53 41 50 32 Z"
        fill="#fee9cb"
      />
      <path d={HEAD} fill="none" stroke={LINE} strokeWidth="4.5" strokeLinejoin="round" />
      <path
        d={closed ? 'M24 44 C28 51.5 36 51.5 40 44 M60 44 C64 51.5 72 51.5 76 44' : 'M24 48.5 C27 41 36 40.5 40 47.5 M60 47.5 C64 40.5 73 41 76 48.5'}
        fill="none"
        stroke="#21071f"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path d="M50 56 C50 63.5 41 64.5 39 59 M50 56 C50 63.5 59 64.5 61 59" fill="none" stroke="#b05560" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M45 50 Q50 47.5 55 50 Q54.5 55 50 57 Q45.5 55 45 50 Z" fill="#ec6f75" />
      <path d="M8 54 L23 55.5 M9 63.5 L23 60.5 M92 54 L77 55.5 M91 63.5 L77 60.5" stroke="#fff6e8" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function XMark({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M8.5 8.5 L23.5 23.5 M23.5 8.5 L8.5 23.5" stroke={color} strokeWidth="4.6" strokeLinecap="round" />
    </svg>
  )
}
