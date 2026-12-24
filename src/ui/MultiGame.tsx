import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import dormido from '../assets/dormido.webp'
import duelo from '../assets/duelo.webp'
import triste from '../assets/triste.webp'
import { sfx } from '../audio/player'
import { canUndo, newGame, receiveCats, rejectCat, setX, toggleX, undo, type GameState } from '../core/game'
import { CAT, X, type Mark } from '../core/types'
import { LIVES, MAX_X, type MatchView, type Wrong } from '../net/catdoku'
import type { Connection, Room, Snapshot } from '../net/connection'
import type { PlayerView } from '../net/protocol'
import { Board } from './Board'
import { Cat } from './Cat'
import { Art, Button, Dialog, EndScreen, formatTime } from './common'
import { useHome, Versus } from './Friends'
import { Help } from './Game'
import { Icon } from './Icon'
import { MODE_TEXT, TEAMS } from './modes'
import { FUR, PLAYER_COLORS } from './palette'
import { Shell } from './Shell'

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
    <Shell
      wide
      title={MODE_TEXT[options.mode].name}
      pill={`${options.n}×${options.n}${rounds ? ` · Ronda ${room.round}` : ''}`}
      back={() => (phase === 'finished' ? onLeave() : setLeaving(true))}
      backLabel="Salir"
    >
      {(lives !== null || phase === 'playing') && (
        <div className="flex justify-center gap-2 pt-2">
          {lives !== null && (
            <div role="img" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-bar px-2 py-1.5 font-bold ring-1 ring-inset ring-line/50" aria-label={`${Math.max(0, lives)} vidas`}>
              Vidas:
              <span className="flex gap-1">
                {Array.from({ length: LIVES }, (_, k) => (
                  <Icon key={k} name={k < lives ? 'heart' : 'heartEmpty'} className={`h-5 w-5 ${k < lives ? 'text-[#fb5c60]' : 'text-cream/50'}`} />
                ))}
              </span>
            </div>
          )}
          {phase === 'playing' && (
            <div className={`flex items-center justify-center gap-2 rounded-xl bg-cream px-4 py-1.5 font-bold text-ink ${lives === null ? '' : 'flex-1'}`}>
              <Icon name="clock" className="h-5 w-5" />
              <span className="font-medium">Quedan</span>
              <span className={`tabular-nums ${seconds < 30 ? 'text-danger' : ''}`}>{formatTime(seconds)}</span>
            </div>
          )}
        </div>
      )}
      <div className="pt-2" />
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
          <div className="text-xl font-bold text-cream/70">{rounds ? `Ronda ${room.round}` : 'Preparados'}</div>
          <div key={seconds} className="cat-pop font-display text-9xl font-black tabular-nums text-sun">
            {Math.min(3, Math.max(1, seconds))}
          </div>
        </div>
      )}

      {leaving && (
        <Dialog title="¿Salir de la partida?" tone="red">
          <p className="mb-5 text-cream/80">Pierdes tu sitio y los demás siguen sin ti.</p>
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
    </Shell>
  )
}

export function Offline() {
  return (
    <p role="status" className="rounded-xl bg-panel-2 px-3 py-1.5 text-center text-sm font-bold ring-1 ring-sun/60">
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
                  {options.wins > 1 && (
                    <>
                      {' · '}
                      {Math.max(0, ...members.map((p) => p.points))}/{options.wins} <Icon name="star" className="inline h-3 w-3 align-[-1px]" />
                    </>
                  )}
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
    <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(4, players.length)}, minmax(0, 1fr))` }}>
      {players.map((p) => (
        <li
          key={p.id}
          aria-label={`${p.nick}${p.bot === null ? '' : ' (bot)'}: ${p.score} ${marathon ? 'tableros' : 'gatos'}${rounds ? `, ${p.points} de ${options.wins} rondas` : ''}${p.online ? '' : ', sin conexión'}`}
          className={`relative overflow-hidden rounded-xl bg-panel px-1.5 py-1 ${p.id === you ? 'ring-2 ring-cream' : ''} ${p.online && !p.out ? '' : 'opacity-45'}`}
        >
          <div className="flex items-center gap-1">
            <div className="relative shrink-0">
              <Cat className="h-7 w-8" fur={PLAYER_COLORS[p.color]} closed={!p.online || p.out > 0} />
              {p.bot !== null && (
                <Icon name="bot" className="absolute -left-1 -top-0.5 h-4 w-4 rounded bg-ink p-px text-cream" />
              )}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-bold text-cream/80">{p.nick}</div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-1 text-sm font-extrabold tabular-nums">
                {p.playing || p.out === room.round ? p.score : <span className="text-xs font-medium text-cream/70">{p.out ? 'fuera' : 'espera'}</span>}
                {rounds && (
                  <span className="whitespace-nowrap text-xs text-sun">
                    {p.points}/{options.wins} <Icon name="star" className="inline h-3 w-3 align-[-1px]" />
                  </span>
                )}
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
        return [i, { fur: p ? PLAYER_COLORS[p.color] : FUR.grey, rival: against && !friend }]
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
      <div className="board-area mb-2">
        <div className="board-fit">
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
      <div className="flex min-h-[96px] flex-col justify-end">
        {!playing ? (
          <Result room={room} you={you} at={at} online={online} connection={connection} onLeave={onLeave} />
        ) : !me?.playing ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-medium text-cream/80">
            {me?.out
              ? `Has caído en la ronda ${me.out}. Estás viendo a quien va primero.`
              : mode === 'coop' || mode === 'knockout'
                ? 'Has llegado con la partida empezada: juegas en la siguiente.'
                : 'Has llegado con la ronda empezada: juegas en la siguiente.'}
          </p>
        ) : mode === 'knockout' && me.score === match.n ? (
          <p className="rounded-2xl bg-panel p-4 text-center font-bold text-sun">¡Completado! Te has salvado. Faltan los demás…</p>
        ) : (
          <div className="flex flex-col gap-2">
            {locked ? (
              <div role="status" className="relative overflow-hidden rounded-2xl bg-[#6e1026] px-5 py-3.5 text-center text-lg font-bold">
                <div className="absolute inset-y-0 left-0 bg-danger" style={{ width: `${Math.min(100, blocked / 50)}%` }} />
                <span className="relative">{wrong.size ? 'Ahí no hay gato. Espera' : 'Tablero nuevo en'} {Math.ceil(blocked / 1000)} s</span>
              </div>
            ) : coop ? (
              <p className="rounded-2xl bg-panel px-4 py-3.5 text-center font-bold text-cream/85">
                {cats.length} de {match.n} gatos entre todos
              </p>
            ) : (
              <div className="flex gap-2">
                <Button variant="ghost" className="flex flex-1 items-center justify-center gap-2 !px-2" disabled={!canUndo(game)} onClick={() => setGame((g) => undo(g))}>
                  <Icon name="undo" className="h-6 w-6 text-sun" /> Deshacer
                </Button>
                {mode === 'marathon' && (
                  <Button
                    variant="primary"
                    className="flex flex-1 items-center justify-center gap-2 !px-2"
                    disabled={!online}
                    onClick={() => connection.send({ t: 'move', round: room.round, move: { skip: match.board } })}
                  >
                    <Icon name="skip" /> Saltar +5 s
                  </Button>
                )}
              </div>
            )}
            <Help />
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
  // Primero se ve el tablero resuelto, con la ola de gatos, y luego el resultado
  const [shown, setShown] = useState(false)
  const [peeked, setPeeked] = useState(false)
  const finished = room.phase === 'finished'
  useEffect(() => {
    if (!finished) return
    const id = window.setTimeout(() => setShown(true), 1600)
    return () => window.clearTimeout(id)
  }, [finished])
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
      <div className="fade-up rounded-2xl bg-panel p-4 text-center">
        <p className="font-display text-xl font-extrabold text-sun">
          {text}
        </p>
        <p className="mt-1 text-cream/70">Siguiente ronda en {Math.ceil(left / 1000)}…</p>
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
  const text = title.replace(/^./, (c) => c.toUpperCase())
  if (!shown)
    return (
      <div className="fade-up flex items-center gap-3 rounded-2xl bg-panel p-3">
        <p className="min-w-0 flex-1 text-center font-display text-lg font-extrabold leading-tight text-sun">{text}</p>
        {peeked && (
          <Button className="!px-4 !py-2.5 !text-base" variant="primary" onClick={() => setShown(true)}>
            Resultado
          </Button>
        )}
      </div>
    )

  return (
    <EndScreen
      title={text}
      subtitle={`${MODE_TEXT[mode].name} · ${room.options.n}×${room.options.n}`}
      art={<Art src={won ? duelo : mode === 'coop' ? triste : dormido} className="max-h-[26dvh]" />}
      footer={
        <>
          {room.host === you ? (
            <Button variant="primary" className="!text-[22px]" disabled={!room.ready || !online} onClick={() => connection.send({ t: 'start' })}>
              Revancha
            </Button>
          ) : (
            <p className="py-1 text-center font-bold text-cream/85">La revancha la pone {host?.nick}.</p>
          )}
          <div className="flex gap-3">
            <Button
              className="flex-1 !px-2 !text-base"
              onClick={() => {
                setPeeked(true)
                setShown(false)
              }}
            >
              Ver tablero
            </Button>
            {room.host === you && (
              <Button className="flex-1 !px-2 !text-base" disabled={!online} onClick={() => connection.send({ t: 'lobby' })}>
                Sala
              </Button>
            )}
            <Button className="flex-1 !px-2 !text-base" variant="ghost" onClick={onLeave}>
              Salir
            </Button>
          </div>
        </>
      }
    >
      {!online && <Offline />}
      <Ranking room={room} you={you} />
      {bots && <p className="text-sm font-medium text-cream/75">Con bots no cuenta para las estadísticas.</p>}
      {!bots && rivals.length > 0 && (
        <p className="flex flex-wrap justify-center gap-x-4 font-medium text-cream/85">
          {rivals.map((f) => (
            <span key={f.pid}>
              Tú <Versus friend={f} /> {f.nick}
            </span>
          ))}
        </p>
      )}
    </EndScreen>
  )
}

/** Cómo ha quedado cada uno, con quien gana arriba. */
function Ranking({ room, you }: { room: Room; you: number }) {
  const { options, champions } = room
  const first = (p: PlayerView) => (champions.includes(p.id) ? 1 : 0)
  const list = [...room.players].sort((a, b) => first(b) - first(a) || (b.out || 99) - (a.out || 99) || b.points - a.points || b.score - a.score)
  const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`
  const result = (p: PlayerView) =>
    options.mode === 'knockout'
      ? p.out
        ? `cae en la ${p.out}`
        : first(p)
          ? 'en pie'
          : ''
      : options.wins > 1
        ? many(p.points, 'ronda', 'rondas')
        : options.mode === 'marathon'
          ? many(p.score, 'tablero', 'tableros')
          : many(p.score, 'gato', 'gatos')
  return (
    <ul className="w-full space-y-1.5 text-left">
      {list.map((p) => (
        <li key={p.id} className={`flex items-center gap-3 rounded-2xl px-3 ${list.length > 4 ? 'py-1' : 'py-2'} ${first(p) ? 'bg-panel-2' : 'bg-panel'} ${p.online ? '' : 'opacity-60'}`}>
          <Cat className="h-9 w-11 shrink-0" fur={PLAYER_COLORS[p.color]} closed={!first(p)} />
          <span className="min-w-0 flex-1 truncate text-lg font-bold">
            {p.id === you ? 'Tú' : p.nick}
            {p.team !== null && <span className="ml-2 text-sm" style={{ color: TEAMS[p.team].color }}>{TEAMS[p.team].name}</span>}
          </span>
          {p.bot !== null && <Icon name="bot" className="h-5 w-5 text-cream/70" />}
          <span className="font-bold tabular-nums">{result(p)}</span>
        </li>
      ))}
    </ul>
  )
}
