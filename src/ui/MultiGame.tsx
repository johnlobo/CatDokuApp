import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { sfx } from '../audio/player'
import { canUndo, newGame, receiveCats, rejectCat, setX, toggleX, undo, type GameState } from '../core/game'
import { CAT, X, type Mark } from '../core/types'
import { LIVES, MAX_X, type MatchView, type Wrong } from '../net/catdoku'
import type { Connection, Room, Snapshot } from '../net/connection'
import type { PlayerView } from '../net/protocol'
import { Board } from './Board'
import { Cat } from './Cat'
import { Button, Dialog, formatTime } from './common'
import { useHome, Versus } from './Friends'
import { MODE_TEXT, TEAMS } from './modes'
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
  const rounds = options.wins > 1 || options.mode === 'knockout'
  const lives = room.match?.lives ?? null

  // Maratón: un tablero más
  const mine = room.players.find((p) => p.id === state.you)?.score ?? 0
  const boards = useRef(mine)
  useEffect(() => {
    if (options.mode === 'marathon' && phase === 'playing' && mine > boards.current) sfx('win', 3)
    boards.current = mine
  }, [mine, options.mode, phase])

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
          <div className="whitespace-nowrap text-lg font-extrabold leading-tight">{MODE_TEXT[options.mode].name}</div>
          <div className="truncate text-sm text-white/60">
            {options.n}×{options.n}
            {rounds ? ` · Ronda ${room.round}` : ''}
          </div>
        </div>
        {lives !== null && (
          <div className="rounded-xl bg-panel px-2.5 py-1.5 text-center" aria-label={`${Math.max(0, lives)} vidas`}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">Vidas</div>
            <div className="text-lg leading-tight">
              {Array.from({ length: LIVES }, (_, k) => (
                <span key={k} className={k < lives ? 'text-[#ff5a5f]' : 'text-white/20'}>
                  ♥
                </span>
              ))}
            </div>
          </div>
        )}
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
          key={`${room.match.board}:${room.match.regions}`}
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
          <div className="text-xl font-bold text-white/70">{rounds ? `Ronda ${room.round}` : 'Preparados'}</div>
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
  if (options.mode === 'teams')
    return (
      <div className="mb-2 grid grid-cols-2 gap-2">
        {TEAMS.map(({ name, color }, team) => {
          const members = players.filter((p) => p.team === team)
          const cats = members.reduce((sum, p) => sum + p.score, 0)
          return (
            <section key={name} aria-label={`Equipo ${name}: ${cats} gatos`} className="rounded-xl p-1" style={{ boxShadow: `inset 0 0 0 2px ${color}` }}>
              <div className="flex items-baseline justify-between px-1.5 pb-0.5 text-sm font-extrabold" style={{ color }}>
                {name}
                <span className="tabular-nums">
                  {cats}
                  {options.wins > 1 && ` · ${Math.max(0, ...members.map((p) => p.points))}/${options.wins}★`}
                </span>
              </div>
              <PlayerList players={members} room={room} you={you} />
            </section>
          )
        })}
      </div>
    )
  return (
    <div className="mb-2">
      <PlayerList players={players} room={room} you={you} />
    </div>
  )
}

function PlayerList({ players, room, you }: { players: PlayerView[]; room: Room; you: number }) {
  const { options } = room
  const marathon = options.mode === 'marathon'
  const rounds = options.wins > 1 && options.mode !== 'teams'
  // En maratón no hay un total: la barra compara con quien va primero
  const full = marathon ? Math.max(1, ...room.players.map((p) => p.score)) : options.n
  if (!players.length) return null
  return (
    <ul className=" grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(4, players.length)}, minmax(0, 1fr))` }}>
      {players.map((p) => (
        <li
          key={p.id}
          aria-label={`${p.nick}${p.bot === null ? '' : ' (bot)'}: ${p.score} ${marathon ? 'tableros' : 'gatos'}${rounds ? `, ${p.points} de ${options.wins} rondas` : ''}${p.online ? '' : ', sin conexión'}`}
          className={`relative overflow-hidden rounded-xl bg-panel px-1.5 py-1 ${p.id === you ? 'ring-2 ring-white/70' : ''} ${p.online && !p.out ? '' : 'opacity-45'}`}
        >
          <div className="flex items-center gap-1">
            <div className="relative shrink-0">
              <Cat className="h-7 w-7" fur={PLAYER_COLORS[p.color]} closed={!p.online || p.out > 0} />
              {p.bot !== null && (
                <span aria-hidden="true" className="absolute -bottom-1 -right-1 text-[11px] leading-none">
                  🤖
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-bold text-white/80">{p.nick}</div>
              <div className="flex items-baseline justify-between text-sm font-extrabold tabular-nums">
                {p.playing || p.out === room.round ? p.score : <span className="text-xs font-semibold text-white/50">{p.out ? 'fuera' : 'espera'}</span>}
                {rounds && <span className="text-xs text-cpc-yellow">{p.points}/{options.wins}★</span>}
              </div>
            </div>
          </div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${(p.score / full) * 100}%`, background: PLAYER_COLORS[p.color] }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

function board(match: MatchView, autoMark: boolean): GameState {
  const { n, regions } = match
  const rows = Array.from({ length: n }, (_, r) => Array.from(regions.slice(r * n, (r + 1) * n), (d) => parseInt(d, 36)))
  const game = newGame({ level: 0, n, regions: rows, solution: [] }, Infinity, { lives: 0, hintCostSeconds: 0 })
  const failed = setX(match.wrong.reduce(rejectCat, game), match.xs ?? [], true)
  // En cooperativo se queda en rojo el último fallo, sea de quien sea
  return receiveCats(
    { ...failed, wrong: null, history: [] },
    match.cats.map(([i]) => i),
    autoMark,
  )
}

const count = (marks: readonly Mark[], mark: Mark) => marks.filter((m) => m === mark).length

const DRAFT_MS = 2500

/**
 * Las X de cooperativo: se ven al tocar, sin esperar al servidor, y se mandan
 * juntas unas cuantas veces por segundo. Si no llega la respuesta, se quitan.
 */
function useDraft(xs: number[] | null, send: (cells: number[], on: boolean) => void) {
  const [cells, setCells] = useState<ReadonlyMap<number, boolean>>(() => new Map())
  const queue = useRef(new Map<number, boolean>())
  const timer = useRef(0)
  const expiry = useRef(0)
  const latest = useRef(send)
  latest.current = send

  // Lo que el servidor ya tiene deja de ser un borrador
  useEffect(() => {
    if (!xs) return
    const known = new Set(xs)
    setCells((old) => (old.size ? new Map([...old].filter(([i, on]) => known.has(i) !== on)) : old))
  }, [xs])

  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      window.clearTimeout(expiry.current)
    },
    [],
  )

  const flush = () => {
    timer.current = 0
    for (const on of [true, false]) {
      const list = [...queue.current].flatMap(([i, value]) => (value === on ? [i] : []))
      for (let k = 0; k < list.length; k += MAX_X) latest.current(list.slice(k, k + MAX_X), on)
    }
    queue.current.clear()
  }

  const put = (list: number[], on: boolean) => {
    if (!list.length) return
    for (const i of list) queue.current.set(i, on)
    setCells((old) => new Map([...old, ...list.map((i): [number, boolean] => [i, on])]))
    if (!timer.current) timer.current = window.setTimeout(flush, 250)
    window.clearTimeout(expiry.current)
    expiry.current = window.setTimeout(() => setCells(new Map()), DRAFT_MS)
  }

  return { cells, put }
}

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
  const [own, setGame] = useState(() => board(match, autoMark))
  const { mode } = room.options
  const coop = mode === 'coop'
  const [wrong, setWrong] = useState(() => new Set(match.wrong))
  const [until, setUntil] = useState(() => at + match.blocked)
  const blocked = useLeft(until)
  const playing = room.phase === 'playing'
  const me = room.players.find((p) => p.id === you)
  const locked = playing && blocked > 0
  const canPlay = playing && !!me?.playing && !locked
  const draft = useDraft(match.xs, (cells, on) => connection.send({ t: 'move', round: room.round, move: { x: cells, on } }))
  // En cooperativo, y para quien solo mira, el tablero es el que manda el servidor
  const live = coop || !me?.playing
  const game = useMemo(() => {
    if (!live) return own
    const state = [...draft.cells].reduce((g, [i, on]) => setX(g, [i], on), board(match, autoMark && coop))
    return { ...state, history: [], wrong: coop ? (match.wrong.at(-1) ?? null) : null }
  }, [live, own, match, draft.cells, autoMark, coop])

  useEffect(() => {
    onWrong.current = (event) => {
      if (coop) return // lo oyen todos, por las vidas
      sfx('wrong')
      navigator.vibrate?.([40, 40, 40])
      setGame((g) => rejectCat(g, event.wrong))
      setWrong((w) => new Set(w).add(event.wrong))
      setUntil(performance.now() + event.blocked)
    }
    return () => {
      onWrong.current = () => {}
    }
  }, [onWrong, coop])

  const { lives } = match
  const before = useRef(lives)
  useEffect(() => {
    if (lives !== null && before.current !== null && lives < before.current) {
      sfx('wrong')
      navigator.vibrate?.([40, 40, 40])
    }
    before.current = lives
  }, [lives])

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

  const won = room.roundWinners.includes(you)
  useEffect(() => {
    if (!playing) sfx(won ? 'win' : 'lost', match.n)
  }, [playing, won, match.n])

  const { players } = room
  const team = me?.team ?? null
  const owners = useMemo(() => {
    const owner = new Map(players.map((p) => [p.id, p]))
    const against = mode === 'conquest' || mode === 'teams'
    return new Map(
      cats.map(([i, id]) => {
        const p = owner.get(id)
        const friend = id === you || (team !== null && p?.team === team)
        return [i, { fur: p ? PLAYER_COLORS[p.color] : '#8b8798', rival: against && !friend }]
      }),
    )
  }, [cats, players, you, team, mode])

  const paint = (cells: number[], on: boolean) => draft.put(cells.filter((i) => game.marks[i] !== CAT && !wrong.has(i) && !match.wrong.includes(i)), on)

  const change = (next: GameState) => {
    if (next === game) return
    setGame(next)
    sfx(count(next.marks, X) > count(game.marks, X) ? 'mark' : 'erase')
  }

  const placeCat = (cell: number) => {
    if (!canPlay || !online || performance.now() < until || game.marks[cell] === CAT || wrong.has(cell) || match.wrong.includes(cell)) return
    connection.send({ t: 'move', round: room.round, move: mode === 'marathon' ? { cell, board: match.board } : { cell } })
  }

  return (
    <>
      <div className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-[min(100%,calc(100dvh-var(--around)))]" style={{ '--around': mode === 'teams' ? '345px' : '310px' } as CSSProperties}>
          <Board
            locked={locked}
            game={canPlay || locked ? game : { ...game, status: 'won' }}
            wave={!playing && won}
            owners={owners}
            missed={match.solution?.filter((i) => !owners.has(i))}
            onTap={(i) => {
              if (!canPlay) return
              if (!coop) return change(toggleX(game, i))
              const on = game.marks[i] !== X
              sfx(on ? 'mark' : 'erase')
              paint([i], on)
            }}
            onCat={placeCat}
            onPaint={(cells, on, stroke) => {
              if (!canPlay) return
              if (coop) paint(cells, on)
              else setGame((g) => setX(g, cells, on, stroke))
            }}
          />
        </div>
      </div>
      <div className="mt-3 min-h-[112px]">
        {!playing ? (
          <Result room={room} you={you} at={at} online={online} connection={connection} onLeave={onLeave} />
        ) : !me?.playing ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-semibold text-white/80">
            {me?.out
              ? `Has caído en la ronda ${me.out}. Estás viendo a quien va primero.`
              : mode === 'coop' || mode === 'knockout'
                ? 'Has llegado con la partida empezada: juegas en la siguiente.'
                : 'Has llegado con la ronda empezada: juegas en la siguiente.'}
          </p>
        ) : mode === 'knockout' && me.score === match.n ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-bold text-cpc-yellow">¡Completado! Te has salvado. Faltan los demás…</p>
        ) : (
          <div className="flex flex-col gap-2">
            {locked ? (
              <div role="status" className="relative overflow-hidden rounded-2xl bg-[#6e0d12] px-5 py-3.5 text-center text-lg font-bold">
                <div className="absolute inset-y-0 left-0 bg-[#c0262d]" style={{ width: `${Math.min(100, blocked / 50)}%` }} />
                <span className="relative">{wrong.size ? 'Ahí no hay gato. Espera' : 'Tablero nuevo en'} {Math.ceil(blocked / 1000)} s</span>
              </div>
            ) : coop ? (
              <p className="rounded-2xl bg-panel px-4 py-3.5 text-center font-bold text-white/85">
                {cats.length} de {match.n} gatos entre todos
              </p>
            ) : (
              <div className="flex gap-2">
                <Button className="flex-1 !px-2" disabled={!canUndo(game)} onClick={() => setGame((g) => undo(g))}>
                  Deshacer
                </Button>
                {mode === 'marathon' && (
                  <Button
                    className="flex-1 !px-2"
                    disabled={!online}
                    onClick={() => connection.send({ t: 'move', round: room.round, move: { skip: match.board } })}
                  >
                    Saltar <span className="text-sm text-cpc-yellow">5 s</span>
                  </Button>
                )}
              </div>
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

/** Cooperativo no lo gana nadie: sale o no sale. */
function coopTitle({ options, champions, match }: Room): string | null {
  if (options.mode !== 'coop') return null
  if (champions.length) return '¡Lo habéis conseguido!'
  return (match?.lives ?? 0) < 0 ? 'Os habéis quedado sin vidas' : 'Se acabó el tiempo'
}

type ResultProps = Pick<RoundProps, 'room' | 'you' | 'at' | 'online' | 'connection' | 'onLeave'>

function Result({ room, you, at, online, connection, onLeave }: ResultProps) {
  const left = useLeft(room.left === null ? null : at + room.left)
  const { me } = useHome()
  const { mode } = room.options
  const teamName = (id: number) => `el equipo ${TEAMS[room.players.find((p) => p.id === id)?.team ?? 0].name}`
  if (room.phase === 'roundEnd') {
    const [first] = room.roundWinners
    const winner = room.players.find((p) => p.id === first)
    const fallen = room.players.find((p) => p.out === room.round)
    const text =
      mode === 'knockout'
        ? !fallen
          ? 'Ronda terminada'
          : fallen.id === you
            ? 'Has caído'
            : `Cae ${fallen.nick}`
        : room.roundWinners.includes(you)
          ? mode === 'teams'
            ? '¡Ganáis la ronda!'
            : '¡Ganas la ronda!'
          : mode === 'teams' && first !== undefined
            ? `La ronda es para ${teamName(first)}`
            : winner
              ? `La ronda es para ${winner.nick}`
              : 'Nadie gana la ronda'
    return (
      <div className="fade-up rounded-2xl bg-panel p-4 text-center ring-1 ring-cpc-yellow/40">
        <p className="text-xl font-extrabold text-cpc-yellow">
          {text}
        </p>
        <p className="mt-1 text-white/70">Siguiente ronda en {Math.ceil(left / 1000)}…</p>
      </div>
    )
  }

  const champions = room.players.filter((p) => room.champions.includes(p.id))
  const won = room.champions.includes(you)
  const sides = new Set(champions.map((p) => p.team))
  const title = coopTitle(room) ?? (!champions.length
    ? 'No ha ganado nadie'
    : mode === 'teams' && sides.size === 1
      ? won
        ? '¡Habéis ganado la partida!'
        : `Gana ${teamName(champions[0].id)}`
      : champions.length > 1
      ? `Empate: ${names(champions)}`
      : champions[0].id === you
        ? '¡Has ganado la partida!'
        : `Gana ${champions[0].nick}`)
  const host = room.players.find((p) => p.id === room.host)
  const team = room.players.find((p) => p.id === you)?.team ?? null
  const against = mode === 'coop' ? [] : room.players.filter((p) => team === null || p.team !== team)
  const rivals = (me?.friends ?? []).filter((f) => against.some((p) => p.pid === f.pid)).slice(0, 4)
  const bots = room.players.some((p) => p.bot !== null)
  const small = '!px-2 !py-2.5 !text-base'
  return (
    <div className="fade-up rounded-2xl bg-panel p-3 text-center ring-1 ring-cpc-yellow/40">
      <p className="mb-2 text-xl font-extrabold text-cpc-yellow">{title}</p>
      {bots && <p className="-mt-1 mb-2 text-sm text-white/60">Con bots no cuenta para las estadísticas.</p>}
      {!bots && rivals.length > 0 && (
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
          <Button className={`flex-1 ${small}`} variant="primary" disabled={!room.ready || !online} onClick={() => connection.send({ t: 'start' })}>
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
