import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { sfx } from '../audio/player'
import { canUndo, newGame, receiveCats, rejectCat, setX, toggleX, undo, type GameState } from '../core/game'
import { CAT, X, type Mark } from '../core/types'
import type { MatchView, Wrong } from '../net/catdoku'
import type { Connection, Room, Snapshot } from '../net/connection'
import type { PlayerView } from '../net/protocol'
import { Board } from './Board'
import { Cat } from './Cat'
import { Button, Dialog, formatTime } from './common'
import { useHome, Versus } from './Friends'
import { PLAYER_COLORS } from './palette'

/** Milisegundos que faltan para `deadline` (performance.now()); se vuelve a pintar cada décima. */
function useLeft(deadline: number | null): number {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (deadline === null) return
    setNow(performance.now())
    const id = window.setInterval(() => {
      const time = performance.now()
      setNow(time)
      if (time >= deadline) window.clearInterval(id)
    }, 100)
    return () => window.clearInterval(id)
  }, [deadline])
  return deadline === null ? 0 : Math.max(0, deadline - now)
}

interface Props {
  state: Snapshot
  connection: Connection
  onWrong: RefObject<(event: Wrong) => void>
  autoMark: boolean
  onLeave: () => void
}

/** La partida: cuenta atrás, ronda y resultados, sin cambiar de pantalla. */
export function MultiGame({ state, connection, onWrong, autoMark, onLeave }: Props) {
  const [leaving, setLeaving] = useState(false)
  const room = state.room!
  const { phase, options } = room
  const left = useLeft(room.left === null ? null : state.at + room.left)
  const seconds = Math.ceil(left / 1000)
  const online = state.status === 'online'

  useEffect(() => {
    const last = phase === 'countdown' ? 3 : phase === 'playing' ? 10 : 0
    if (seconds >= 1 && seconds <= last) sfx('tick')
  }, [phase, seconds])

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[max(10px,env(safe-area-inset-top))]">
      <header className="mb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => (phase === 'finished' ? onLeave() : setLeaving(true))}
          aria-label="Salir"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-panel text-2xl text-white/80 active:bg-panel-2"
        >
          ‹
        </button>
        <div className="min-w-0 flex-1">
          <div className="whitespace-nowrap text-lg font-extrabold leading-tight">{options.mode === 'race' ? 'Carrera' : 'Conquista'}</div>
          <div className="truncate text-sm text-white/60">
            {options.n}×{options.n}
            {options.wins > 1 ? ` · Ronda ${room.round}` : ''}
          </div>
        </div>
        {phase === 'playing' && (
          <div className="min-w-[78px] rounded-xl bg-panel px-2.5 py-1.5 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">Quedan</div>
            <div className={`text-lg font-extrabold tabular-nums leading-tight ${seconds < 30 ? 'text-[#ff5a5f]' : 'text-cpc-yellow'}`}>
              {formatTime(seconds)}
            </div>
          </div>
        )}
      </header>
      <Players room={room} you={state.you} />
      {!online && <Offline />}

      {room.match ? (
        <Round
          key={room.match.regions}
          room={room}
          match={room.match}
          you={state.you}
          at={state.at}
          online={online}
          connection={connection}
          onWrong={onWrong}
          autoMark={autoMark}
          onLeave={onLeave}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4" role="timer">
          <div className="text-xl font-bold text-white/70">{options.wins > 1 ? `Ronda ${room.round}` : 'Preparados'}</div>
          <div key={seconds} className="cat-pop text-9xl font-black tabular-nums text-cpc-yellow drop-shadow-[0_5px_0_#800000]">
            {Math.min(3, Math.max(1, seconds))}
          </div>
        </div>
      )}

      {leaving && (
        <Dialog title="¿Salir de la partida?" tone="red">
          <p className="mb-5 text-white/80">Pierdes tu sitio y los demás siguen sin ti.</p>
          <div className="flex flex-col gap-2">
            <Button variant="danger" onClick={onLeave}>
              Salir
            </Button>
            <Button variant="ghost" onClick={() => setLeaving(false)}>
              Seguir jugando
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

export function Offline() {
  return (
    <p role="status" className="rounded-xl bg-[#ff8000]/25 px-3 py-1.5 text-center text-sm font-bold ring-1 ring-cpc-orange/60">
      Sin conexión. Volviendo a la partida…
    </p>
  )
}

function Players({ room, you }: { room: Room; you: number }) {
  const { players, options } = room
  return (
    <ul className="mb-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(4, players.length)}, minmax(0, 1fr))` }}>
      {players.map((p) => (
        <li
          key={p.id}
          aria-label={`${p.nick}: ${p.score} gatos${options.wins > 1 ? `, ${p.points} de ${options.wins} rondas` : ''}${p.online ? '' : ', sin conexión'}`}
          className={`relative overflow-hidden rounded-xl bg-panel px-1.5 py-1 ${p.id === you ? 'ring-2 ring-white/70' : ''} ${p.online ? '' : 'opacity-45'}`}
        >
          <div className="flex items-center gap-1">
            <Cat className="h-7 w-7 shrink-0" fur={PLAYER_COLORS[p.color]} closed={!p.online} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-bold text-white/80">{p.nick}</div>
              <div className="flex items-baseline justify-between text-sm font-extrabold tabular-nums">
                {p.playing ? p.score : <span className="text-xs font-semibold text-white/50">espera</span>}
                {options.wins > 1 && <span className="text-xs text-cpc-yellow">{p.points}/{options.wins}★</span>}
              </div>
            </div>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${(p.score / options.n) * 100}%`, background: PLAYER_COLORS[p.color] }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

function board(match: MatchView, autoMark: boolean): GameState {
  const { n, regions } = match
  const rows = Array.from({ length: n }, (_, r) => Array.from(regions.slice(r * n, (r + 1) * n), Number))
  const game = newGame({ level: 0, n, regions: rows, solution: [] }, Infinity, { lives: 0, hintCostSeconds: 0 })
  const failed = match.wrong.reduce(rejectCat, game)
  return receiveCats(
    { ...failed, wrong: null },
    match.cats.map(([i]) => i),
    autoMark,
  )
}

const count = (marks: readonly Mark[], mark: Mark) => marks.filter((m) => m === mark).length

interface RoundProps {
  room: Room
  match: MatchView
  you: number
  at: number
  online: boolean
  connection: Connection
  onWrong: RefObject<(event: Wrong) => void>
  autoMark: boolean
  onLeave: () => void
}

function Round({ room, match, you, at, online, connection, onWrong, autoMark, onLeave }: RoundProps) {
  // Las X son solo de este móvil; los gatos los pone el servidor
  const [game, setGame] = useState(() => board(match, autoMark))
  const [wrong, setWrong] = useState(() => new Set(match.wrong))
  const [until, setUntil] = useState(() => at + match.blocked)
  const blocked = useLeft(until)
  const playing = room.phase === 'playing'
  const me = room.players.find((p) => p.id === you)
  const locked = playing && blocked > 0
  const canPlay = playing && !!me?.playing && !locked

  useEffect(() => {
    onWrong.current = (event) => {
      sfx('wrong')
      navigator.vibrate?.([40, 40, 40])
      setGame((g) => rejectCat(g, event.wrong))
      setWrong((w) => new Set(w).add(event.wrong))
      setUntil(performance.now() + event.blocked)
    }
    return () => {
      onWrong.current = () => {}
    }
  }, [onWrong])

  const { cats } = match
  const known = useRef(cats)
  useEffect(() => {
    const before = new Set(known.current.map(([i]) => i))
    known.current = cats
    const fresh = cats.filter(([i]) => !before.has(i))
    if (!fresh.length) return
    setGame((g) =>
      receiveCats(
        g,
        fresh.map(([i]) => i),
        autoMark,
      ),
    )
    if (fresh.some(([, owner]) => owner === you)) sfx('cat', cats.filter(([, owner]) => owner === you).length)
    else sfx('hint')
  }, [cats, you, autoMark])

  const won = room.roundWinner === you
  useEffect(() => {
    if (!playing) sfx(won ? 'win' : 'lost', match.n)
  }, [playing, won, match.n])

  const { players } = room
  const owners = useMemo(() => {
    const color = new Map(players.map((p) => [p.id, PLAYER_COLORS[p.color]]))
    return new Map(cats.map(([i, owner]) => [i, { fur: color.get(owner) ?? '#8b8798', rival: owner !== you }]))
  }, [cats, players, you])

  const change = (next: GameState) => {
    if (next === game) return
    setGame(next)
    sfx(count(next.marks, X) > count(game.marks, X) ? 'mark' : 'erase')
  }

  const placeCat = (cell: number) => {
    if (!canPlay || !online || performance.now() < until || game.marks[cell] === CAT || wrong.has(cell)) return
    connection.send({ t: 'move', round: room.round, move: { cell } })
  }

  return (
    <>
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-[min(100%,calc(100dvh-310px))]">
          <Board
            locked={locked}
            game={canPlay || locked ? game : { ...game, status: 'won' }}
            wave={!playing && won}
            owners={owners}
            missed={match.solution?.filter((i) => !owners.has(i))}
            onTap={(i) => canPlay && change(toggleX(game, i))}
            onCat={placeCat}
            onPaint={(cells, on, stroke) => {
              if (canPlay) setGame((g) => setX(g, cells, on, stroke))
            }}
          />
        </div>
      </div>
      <div className="mt-3 min-h-[112px]">
        {!playing ? (
          <Result room={room} you={you} at={at} online={online} connection={connection} onLeave={onLeave} />
        ) : !me?.playing ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-semibold text-white/80">
            Has llegado con la ronda empezada: juegas en la siguiente.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {locked ? (
              <div role="status" className="relative overflow-hidden rounded-2xl bg-[#6e0d12] px-5 py-3.5 text-center text-lg font-bold">
                <div className="absolute inset-y-0 left-0 bg-[#c0262d]" style={{ width: `${Math.min(100, blocked / 50)}%` }} />
                <span className="relative">Ahí no hay gato. Espera {Math.ceil(blocked / 1000)} s</span>
              </div>
            ) : (
              <Button disabled={!canUndo(game)} onClick={() => setGame((g) => undo(g))}>
                Deshacer
              </Button>
            )}
            <p className="text-center text-xs text-white/60">Toca o desliza: X · Toca dos veces o mantén pulsado: gato</p>
          </div>
        )}
      </div>
    </>
  )
}

function names(players: PlayerView[]): string {
  const list = players.map((p) => p.nick)
  return list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`
}

type ResultProps = Pick<RoundProps, 'room' | 'you' | 'at' | 'online' | 'connection' | 'onLeave'>

function Result({ room, you, at, online, connection, onLeave }: ResultProps) {
  const left = useLeft(room.left === null ? null : at + room.left)
  const { me } = useHome()
  const winner = room.players.find((p) => p.id === room.roundWinner)
  if (room.phase === 'roundEnd')
    return (
      <div className="fade-up rounded-2xl bg-panel p-4 text-center ring-1 ring-cpc-yellow/40">
        <p className="text-xl font-extrabold text-cpc-yellow">
          {!winner ? 'Nadie gana la ronda' : winner.id === you ? '¡Ganas la ronda!' : `La ronda es para ${winner.nick}`}
        </p>
        <p className="mt-1 text-white/70">Siguiente ronda en {Math.ceil(left / 1000)}…</p>
      </div>
    )

  const champions = room.players.filter((p) => room.champions.includes(p.id))
  const title = !champions.length
    ? 'No ha ganado nadie'
    : champions.length > 1
      ? `Empate: ${names(champions)}`
      : champions[0].id === you
        ? '¡Has ganado la partida!'
        : `Gana ${champions[0].nick}`
  const others = room.players.filter((p) => p.online).length > 1
  const host = room.players.find((p) => p.id === room.host)
  const rivals = (me?.friends ?? []).filter((f) => room.players.some((p) => p.pid === f.pid))
  const small = '!px-2 !py-2.5 !text-base'
  return (
    <div className="fade-up rounded-2xl bg-panel p-3 text-center ring-1 ring-cpc-yellow/40">
      <p className="mb-2 text-xl font-extrabold text-cpc-yellow">{title}</p>
      {rivals.length > 0 && (
        <p className="-mt-1 mb-2 flex flex-wrap justify-center gap-x-4 text-sm text-white/70">
          {rivals.map((f) => (
            <span key={f.pid}>
              Tú <Versus friend={f} /> {f.nick}
            </span>
          ))}
        </p>
      )}
      {room.host === you ? (
        <div className="flex gap-2">
          <Button className={`flex-1 ${small}`} variant="primary" disabled={!others || !online} onClick={() => connection.send({ t: 'start' })}>
            Revancha
          </Button>
          <Button className={`flex-1 ${small}`} disabled={!online} onClick={() => connection.send({ t: 'lobby' })}>
            Sala
          </Button>
          <Button className={`flex-1 ${small}`} variant="ghost" onClick={onLeave}>
            Salir
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <p className="flex-1 text-sm text-white/70">La revancha la pone {host?.nick}.</p>
          <Button className="!px-4 !py-2.5 !text-base" variant="ghost" onClick={onLeave}>
            Salir
          </Button>
        </div>
      )}
    </div>
  )
}
