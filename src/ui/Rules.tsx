import dormido from '../assets/dormido.webp'
import type { LevelPack } from '../core/types'
import { Cat, XMark } from './Cat'
import { Button, formatTime, Stars } from './common'
import { Icon, NoTouch } from './Icon'
import { Shell } from './Shell'

const cell = 'h-5 w-5 rounded-[5px]'

/** Las tres filas de «Coloca un gato por…», con su dibujo. */
function Places() {
  const row = (on: number, count: number) => Array.from({ length: count }, (_, k) => <span key={k} className={`${cell} ${k === on ? 'bg-sun' : 'bg-cream'}`} />)
  const items = [
    { name: 'Fila', art: <span className="flex gap-[3px]">{row(2, 5)}</span> },
    { name: 'Columna', art: <span className="flex flex-col gap-[3px]">{row(1, 3)}</span> },
    {
      name: 'Región de color',
      art: (
        <span className="grid grid-cols-2 gap-[3px]">
          <span className={`${cell} bg-sun`} />
          <span />
          <span className={`${cell} bg-sun`} />
          <span className={`${cell} bg-sun`} />
        </span>
      ),
    },
  ]
  return (
    <ul className="space-y-2.5">
      {items.map(({ name, art }) => (
        <li key={name} className="flex min-h-[60px] items-center rounded-2xl bg-panel px-4 py-2">
          <span aria-hidden className="flex w-32 justify-center">
            {art}
          </span>
          <span className="flex-1 pl-4 font-display text-lg font-bold">{name}</span>
        </li>
      ))}
    </ul>
  )
}

export function Rules({ pack, onTutorial, onBack }: { pack: LevelPack; onTutorial: () => void; onBack: () => void }) {
  return (
    <Shell>
      <div className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-4 text-[15px] font-medium leading-relaxed">
        <div className="flex items-end justify-between gap-2 pt-3">
          <h1 className="pb-4 text-4xl font-extrabold">Reglas</h1>
          <img src={dormido} alt="" draggable={false} className="pointer-events-none w-[52%]" />
        </div>
        <p className="rounded-2xl bg-sun px-5 py-3 font-display text-lg font-extrabold text-ink">Coloca un gato por…</p>
        <Places />
        <div className="flex items-center gap-4 py-1">
          <NoTouch className="h-[76px] w-[76px] shrink-0" />
          <p className="text-lg font-bold leading-snug">Los gatos no pueden tocarse, ni en diagonal.</p>
        </div>
        <Button variant="primary" className="w-full" onClick={onTutorial}>
          Ver el tutorial
        </Button>
        <h2 className="pt-3 text-xl font-extrabold">Cómo se juega</h2>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <XMark color="#fef1de" className="h-9 w-11 shrink-0" />
          <p>
            <b>Toca</b> una casilla para poner o quitar una X, o <b>desliza</b> el dedo para marcar varias (si empiezas sobre una X, las borra). Son tus notas y nunca se comprueban.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <Cat className="h-9 w-11 shrink-0" />
          <p>
            <b>Toca dos veces</b> o <b>mantén pulsado</b> para poner un gato. Un gato no se quita.
          </p>
        </div>
        <p>
          Tienes <b>una vida</b>: el primer gato equivocado la gasta y el segundo termina la partida.
        </p>
        <p>
          Cada pista cuesta tiempo: la primera suma {pack.hintCostSeconds} s, la segunda {pack.hintCostSeconds * 2} s, la
          tercera {pack.hintCostSeconds * 3} s… Pedirla otra vez lleva a la casilla o pone la X, sin coste.
        </p>
        <p>
          <b>Auto marcado</b> (en los ajustes) tacha la fila, la columna, la región y las vecinas de cada gato que pones.
        </p>
        <p>
          <b>Deshacer</b> quita tus últimas X. No deshace gatos ni las X que pone el juego.
        </p>
        <div className="rounded-2xl bg-panel p-3">
          <p>Cada nivel da estrellas, y puedes repetirlo para mejorarlas:</p>
          <ul className="mt-1">
            <li>
              <Stars count={3} /> sin fallos ni pistas
            </li>
            <li>
              <Stars count={2} /> sin fallos, con pistas
            </li>
            <li>
              <Stars count={1} /> con un fallo
            </li>
          </ul>
        </div>
        <p>
          El <b>reto diario</b> es un tablero nuevo cada día, el mismo para todos, más difícil según avanza la semana. Si
          pierdes puedes repetirlo ese día, pero ya solo da una estrella. Supéralo cada día para mantener la racha.
        </p>
        <p>
          El álbum tiene {pack.worlds.length} <b>mundos</b> de 20 niveles, con tableros de varios tamaños y uno más difícil al final. En
          cada mundo hay siempre tres niveles abiertos: si uno se te atasca, prueba otro. Un mundo se abre al reunir sus
          estrellas o al superar entero el anterior.
        </p>
        <p className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <Icon name="medal" className="h-9 w-9" />
          <span>
            Cada nivel tiene un <b>tiempo de oro</b>. Si lo acabas en ese tiempo o menos, ganas su medalla. No hace falta para avanzar.
          </span>
        </p>
        <p>El tiempo máximo depende del tablero:</p>
        <ul className="space-y-1 rounded-2xl bg-panel p-3 text-sm">
          {Object.entries(pack.limits).map(([n, limit]) => (
            <li key={n} className="flex justify-between gap-2">
              <span>
                {n}×{n}
              </span>
              <span className="tabular-nums text-sun">{formatTime(limit)}</span>
            </li>
          ))}
        </ul>
        <p className="text-cream/75">Todos los niveles tienen una única solución y se resuelven sin adivinar.</p>
      </div>
      <Button variant="ghost" onClick={onBack}>
        Volver
      </Button>
    </Shell>
  )
}
