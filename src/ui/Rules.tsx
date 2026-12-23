import type { LevelPack } from '../core/types'
import { Cat, XMark } from './Cat'
import { Button, formatTime, Stars } from './common'

export function Rules({ pack, onTutorial, onBack }: { pack: LevelPack; onTutorial: () => void; onBack: () => void }) {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(24px,env(safe-area-inset-top))]">
      <h1 className="mb-4 text-center text-3xl font-black text-cpc-yellow">Reglas</h1>
      <div className="flex-1 space-y-4 overflow-y-auto pb-4 text-[15px] leading-relaxed text-white/85">
        <p>
          Coloca un <b>gato</b> en cada fila, cada columna y cada región de color. Dos gatos nunca se tocan, ni siquiera en
          diagonal.
        </p>
        <Button className="w-full" onClick={onTutorial}>
          Ver el tutorial
        </Button>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <XMark color="#fff" className="h-9 w-9 shrink-0" />
          <p>
            <b>Toca</b> una casilla para poner o quitar una X, o <b>desliza</b> el dedo para marcar varias (si empiezas sobre una X, las borra). Son tus notas y nunca se comprueban.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/85">
            <Cat className="h-9 w-9" />
          </span>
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
          <b>Auto marcado</b> (en el menú) tacha la fila, la columna, la región y las vecinas de cada gato que pones.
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
        <p>Los niveles se desbloquean al superar el anterior. Cada tramo tiene su límite de tiempo:</p>
        <ul className="space-y-1 rounded-2xl bg-panel p-3 text-sm">
          {pack.tiers.map((t) => (
            <li key={t.tier} className="flex justify-between gap-2">
              <span>
                Niveles {t.firstLevel}–{t.firstLevel + t.count - 1} · {t.name} {t.n}×{t.n}
              </span>
              <span className="tabular-nums text-cpc-yellow">{formatTime(t.timeLimit)}</span>
            </li>
          ))}
        </ul>
        <p className="text-white/60">Todos los niveles tienen una única solución y se resuelven sin adivinar.</p>
      </div>
      <Button variant="primary" onClick={onBack}>
        Volver
      </Button>
    </div>
  )
}
