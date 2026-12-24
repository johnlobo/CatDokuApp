import semana from '../assets/semana.webp'
import type { Progress } from '../storage'
import { Icon } from './Icon'

/** El gato con el calendario: en la hoja, la semana de verdad. */
export function Week({ results, today }: { results: Progress['daily']['results']; today: number }) {
  const monday = today - ((today - 1) % 7)
  return (
    <div className="relative mx-auto w-full max-w-[380px]" style={{ containerType: 'inline-size' }}>
      <img src={semana} alt="" draggable={false} className="pointer-events-none w-full" />
      <div className="absolute text-center font-display font-extrabold" style={{ left: '55%', width: '39%', top: '43.5%', fontSize: '4.2cqw', lineHeight: 1.6, transform: 'rotate(0.4deg)' }}>
        Esta semana
      </div>
      <div className="absolute grid grid-cols-7 text-ink" style={{ left: '49.3%', width: '44.8%', top: '60%', gap: '0.9cqw', transform: 'rotate(0.8deg)' }}>
        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((name, k) => {
          const day = monday + k
          const done = results[day] !== undefined
          return (
            <div key={name} className="text-center font-extrabold" style={{ fontSize: '3.6cqw', lineHeight: 1.35 }}>
              {name}
              <div
                role="img"
                aria-label={done ? 'superado' : day > today ? 'pendiente' : 'sin superar'}
                className={`flex aspect-[1/1.1] items-center justify-center rounded-[1.2cqw] ${done ? (day === today ? 'bg-sun' : 'bg-[#dcbadb]') : day < today ? 'bg-ink/10 text-ink/50' : ''}`}
                style={done || day < today ? undefined : { boxShadow: `inset 0 0 0 0.5cqw ${day === today ? '#fed63b' : '#c9adc4'}` }}
              >
                {done ? <Icon name="check" className="h-[80%] w-[80%]" /> : day < today ? '–' : ''}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
