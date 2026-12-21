/** El gato de CatDoku en vectorial: cabeza con orejas, ojos abiertos o cerrados. */
interface Props {
  /** Color del pelo (por defecto, el naranja del CPC). */
  fur?: string
  /** Color del interior de las orejas, la nariz y el contorno. */
  accent?: string
  closed?: boolean
  className?: string
  title?: string
}

export function Cat({ fur = '#ff8000', accent = '#ff80a0', closed = false, className, title }: Props) {
  const line = '#2a1405'
  return (
    <svg viewBox="0 0 32 32" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <path
        d="M6.2 13.5 L7.2 3.6 L13.2 8.6 Q16 7.9 18.8 8.6 L24.8 3.6 L25.8 13.5 Q28.4 17.6 26.4 22.4 Q23.4 28.6 16 28.6 Q8.6 28.6 5.6 22.4 Q3.6 17.6 6.2 13.5 Z"
        fill={fur}
        stroke={line}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M8.6 7.4 L9.1 12 L11.6 9.6 Z" fill={accent} />
      <path d="M23.4 7.4 L22.9 12 L20.4 9.6 Z" fill={accent} />
      <ellipse cx="16" cy="23.2" rx="5.4" ry="3.8" fill="#fff4e6" opacity="0.9" />
      {closed ? (
        <g stroke={line} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M9.8 17.6 Q11.6 19.2 13.4 17.6" />
          <path d="M18.6 17.6 Q20.4 19.2 22.2 17.6" />
        </g>
      ) : (
        <g>
          <ellipse cx="11.6" cy="17.4" rx="1.9" ry="2.4" fill={line} />
          <ellipse cx="20.4" cy="17.4" rx="1.9" ry="2.4" fill={line} />
          <circle cx="12.2" cy="16.6" r="0.7" fill="#fff" />
          <circle cx="21" cy="16.6" r="0.7" fill="#fff" />
        </g>
      )}
      <path d="M14.6 21.2 L17.4 21.2 L16 22.8 Z" fill={accent} stroke={line} strokeWidth="0.6" strokeLinejoin="round" />
      <g stroke={line} strokeWidth="0.9" strokeLinecap="round" fill="none">
        <path d="M16 22.8 Q14.8 24.6 13.4 24" />
        <path d="M16 22.8 Q17.2 24.6 18.6 24" />
        <path d="M3.4 20.2 L9 21.2" />
        <path d="M3.8 23.6 L9 22.6" />
        <path d="M28.6 20.2 L23 21.2" />
        <path d="M28.2 23.6 L23 22.6" />
      </g>
    </svg>
  )
}

export function XMark({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M9 9 L23 23 M23 9 L9 23" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}
