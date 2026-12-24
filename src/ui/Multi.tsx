import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import grupo from '../assets/grupo.webp'
import { useMusic } from '../audio/player'
import { BOT_LEVELS, LIVES, MODES, RULES, WINS, type Options, type Wrong } from '../net/catdoku'
import { Connection, type Problem, type Snapshot } from '../net/connection'
import { cleanNick, CODE_LENGTH, NICK_MAX, parseCode, type FriendView, type PlayerView } from '../net/protocol'
import { home, serverUrl } from '../net/home'
import { loadSaved, openSeat, save } from '../net/saved'
import { Cat } from './Cat'
import { Art, Button, ShareButton } from './common'
import { Friend, StatsPage, useHome } from './Friends'
import { Icon, Rays } from './Icon'
import { BOTS, describe, MODE_TEXT, playersText, TEAMS, withMode } from './modes'
import { MultiGame, Offline } from './MultiGame'
import { PLAYER_COLORS } from './palette'
import { Shell } from './Shell'

const PROBLEMS: Record<Problem, string> = {
  offline: 'No se puede conectar con el servidor de partidas. Comprueba tu conexión.',
  gone: 'Esa sala no existe o ya se ha cerrado.',
  full: 'La sala está llena.',
  busy: 'Ahora mismo no se puede entrar. Espera un minuto y prueba otra vez.',
  version: 'Hay una versión nueva de CatDoku. Cierra la app y vuelve a abrirla.',
  replaced: 'Esta partida se ha abierto en otra pestaña.',
  restart: 'El servidor se ha reiniciado y la partida se ha perdido.',
}

interface Props {
  /** Código de la sala del enlace con el que se ha abierto la app. */
  invite: string | null
  autoMark: boolean
  onBack: () => void
}

export function Multi({ invite, autoMark, onBack }: Props) {
  const onWrong = useRef<(event: Wrong) => void>(() => {})
  const [connection] = useState(
    () =>
      new Connection(
        serverUrl(),
        (seat) => save({ seat: seat && { ...seat, at: Date.now() } }),
        (event) => onWrong.current(event),
      ),
  )
  const state = useSyncExternalStore(connection.subscribe, connection.get)
  const { room } = state
  /** A quién se invita en cuanto exista la sala. */
  const [guest, setGuest] = useState<FriendView | null>(null)

  useEffect(() => {
    const seat = openSeat()
    if (seat && (!invite || invite === seat.code)) connection.resume(seat)
    else if (invite && home.accepted === invite) {
      const { nick } = loadSaved()
      if (nick) connection.join(invite, nick, home.key())
    }
    const visible = () => {
      if (document.visibilityState === 'visible') connection.wake()
    }
    const online = () => connection.wake()
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('online', online)
    return () => {
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('online', online)
      connection.dispose()
    }
  }, [connection, invite])

  // Mientras se está en la sala, el sitio guardado sigue siendo reciente
  const seated = room !== null
  useEffect(() => {
    if (!seated) return
    home.joined()
    const id = window.setInterval(() => {
      const { seat } = loadSaved()
      if (seat) save({ seat: { ...seat, at: Date.now() } })
    }, 30_000)
    return () => window.clearInterval(id)
  }, [seated])

  useMusic(!room || room.phase === 'lobby' || room.phase === 'finished')

  const leave = () => {
    connection.leave()
    onBack()
  }

  if (room && room.phase !== 'lobby')
    return <MultiGame state={state} connection={connection} onWrong={onWrong} autoMark={autoMark} onLeave={leave} />
  if (room) return <Lobby guest={guest} state={state} connection={connection} onLeave={leave} />
  return <Entrance guest={guest} onGuest={setGuest} state={state} connection={connection} invite={invite} onBack={onBack} />
}

function Page({ title, art, children, footer }: { title: string; art?: string; children: ReactNode; footer: ReactNode }) {
  return (
    <Shell>
      <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pb-4 pt-4">
        <h1 className="text-center text-3xl font-extrabold">{title}</h1>
        {art && <Art src={art} className="max-h-[24dvh]" />}
        {children}
      </div>
      <div className="flex flex-col gap-3 pt-1">{footer}</div>
    </Shell>
  )
}

const FIELD =
  'w-full rounded-xl bg-[#2a0527] px-4 py-3 text-lg font-bold text-cream outline-none ring-1 ring-line/50 placeholder:font-medium placeholder:text-cream/45 focus:ring-2 focus:ring-sun'

interface EntranceProps {
  guest: FriendView | null
  onGuest: (guest: FriendView | null) => void
  state: Snapshot
  connection: Connection
  invite: string | null
  onBack: () => void
}

function Entrance({ guest, onGuest, state, connection, invite, onBack }: EntranceProps) {
  const [saved] = useState(loadSaved)
  const [nick, setNick] = useState(saved.nick)
  const [options, setOptions] = useState(saved.options)
  const [code, setCode] = useState(invite ?? '')
  const [creating, setCreating] = useState<'room' | 'bots' | null>(null)
  /** Con el sitio para el código a la vista. */
  const [joining, setJoining] = useState(invite !== null)
  const [bots, setBots] = useState(saved.bots)
  const [stats, setStats] = useState(false)
  const { me } = useHome()
  const friends = me?.friends ?? []
  const here = friends.filter((f) => f.state !== 'off')
  const busy = state.status !== 'idle'
  const name = cleanNick(nick)
  const wanted = parseCode(code)

  const enter = (go: () => void) => {
    save({ nick: name, options, bots })
    go()
  }

  // Solo hay bots en algunos modos, y en cada uno caben los que caben
  const { min, max } = RULES[options.mode]
  const rivals = Math.min(max - 1, Math.max(min - 1, bots.count))
  const create = (kind: 'room' | 'bots') => {
    if (kind === 'bots' && !RULES[options.mode].bots) setOptions(withMode(options, 'race'))
    setCreating(kind)
  }

  const join = joining ? (
    <form
      className="rounded-2xl bg-panel p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (wanted && name && !busy) enter(() => connection.join(wanted, name, home.key()))
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-cream/70">
          {invite ? 'Te han invitado a la sala' : '¿Te han pasado un código?'}
        </span>
        <input
          className={`${FIELD} text-center !text-2xl uppercase tracking-[0.3em]`}
          value={code}
          maxLength={CODE_LENGTH + 2}
          placeholder="·····"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <Button
        className="mt-3 w-full"
        variant={wanted ? 'primary' : 'secondary'}
        disabled={!wanted || !name || busy}
        onClick={() => wanted && enter(() => connection.join(wanted, name, home.key()))}
      >
        {busy ? 'Conectando…' : 'Entrar en la sala'}
      </Button>
    </form>
  ) : (
    <Button className="w-full" variant="ghost" onClick={() => setJoining(true)}>
      Unirse a una sala
    </Button>
  )

  if (stats)
    return (
      <Page
        title="Tus partidas"
        footer={
          <Button variant="ghost" onClick={() => setStats(false)}>
            Atrás
          </Button>
        }
      >
        <StatsPage />
      </Page>
    )

  return (
    <Page
      title={creating === 'bots' ? 'Contra bots' : creating ? 'Crear sala' : 'Multijugador'}
      art={creating ? undefined : grupo}
      footer={
        <>
          {creating === 'bots' && (
            <Button
              variant="primary"
              disabled={!name || busy}
              onClick={() => enter(() => connection.create(name, options, home.key(), new Array<number>(rivals).fill(bots.level)))}
            >
              {busy ? 'Conectando…' : 'Jugar'}
            </Button>
          )}
          <Button variant="ghost" onClick={creating ? () => (setCreating(null), onGuest(null)) : onBack}>
            {creating ? 'Atrás' : 'Volver al inicio'}
          </Button>
        </>
      }
    >
      {state.problem && (
        <p role="alert" className="rounded-2xl bg-danger/50 p-3 text-center text-sm font-medium ring-1 ring-alert/60">
          {PROBLEMS[state.problem]}
        </p>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-cream/70">Tu apodo</span>
        <input
          className={FIELD}
          value={nick}
          maxLength={NICK_MAX}
          placeholder="Michi"
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setNick(e.target.value)}
        />
      </label>

      {creating === 'bots' ? (
        <>
          <OptionsForm options={options} players={1} bots onChange={setOptions} />
          <div>
            <div className="mb-1.5 text-sm font-bold text-cream/70">Nivel de los bots</div>
            <div className="grid grid-cols-2 gap-2">
              {BOTS.map(({ name }, level) => (
                <Choice key={name} on={bots.level === level} onClick={() => setBots({ ...bots, level })}>
                  {name}
                </Choice>
              ))}
            </div>
            <p className="mt-2 px-1 text-center text-sm leading-snug text-cream/75">{BOTS[bots.level].text}</p>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-bold text-cream/70">Cuántos bots</div>
            <div className="flex gap-1.5">
              {Array.from({ length: max - min + 1 }, (_, k) => min - 1 + k).map((count) => (
                <Choice key={count} on={rivals === count} onClick={() => setBots({ ...bots, count })}>
                  {count}
                </Choice>
              ))}
            </div>
          </div>
        </>
      ) : creating ? (
        <>
          <OptionsForm options={options} players={1} onChange={setOptions} />
          <Button
            className="w-full"
            variant="primary"
            disabled={!name || busy}
            onClick={() => enter(() => connection.create(name, options, home.key()))}
          >
            {busy ? 'Conectando…' : guest ? `Crear sala e invitar a ${guest.nick}` : 'Crear sala'}
          </Button>
        </>
      ) : (
        <>
          {invite && join}
          <Button className="w-full" variant={joining ? 'secondary' : 'primary'} disabled={!name || busy} onClick={() => create('room')}>
            Crear una sala
          </Button>
          {!invite && join}
          <Button className="w-full" disabled={!name || busy} onClick={() => create('bots')}>
            Jugar contra bots
          </Button>
          {here.length > 0 && (
            <section>
              <h2 className="mb-1.5 text-sm font-bold text-cream/70">Compañeros en línea</h2>
              <ul className="space-y-2">
                {here.map((f) => (
                  <Friend key={f.pid} friend={f}>
                    {f.state === 'on' && (
                      <Button
                        className="!px-3 !py-2 !text-base"
                        disabled={!name || busy}
                        onClick={() => {
                          onGuest(f)
                          create('room')
                        }}
                      >
                        Invitar
                      </Button>
                    )}
                  </Friend>
                ))}
              </ul>
            </section>
          )}
          <Button className="w-full" onClick={() => setStats(true)}>
            Estadísticas y compañeros
          </Button>
          {!name && <p className="text-center text-sm text-cream/75">Escribe un apodo para empezar.</p>}
        </>
      )}
    </Page>
  )
}

function Choice({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`flex-1 rounded-xl px-2 py-2.5 font-bold disabled:opacity-40 ${on ? 'bg-sun text-ink' : 'bg-panel text-cream/90'}`}
    >
      {children}
    </button>
  )
}

interface OptionsFormProps {
  options: Options
  players: number
  /** Solo los modos en los que pueden jugar bots. */
  bots?: boolean
  onChange: (options: Options) => void
}

function OptionsForm({ options, players, bots = false, onChange }: OptionsFormProps) {
  return (
    <div className="space-y-3">
      <div>
        <div className="grid grid-cols-2 gap-2">
          {MODES.filter((mode) => !bots || RULES[mode].bots).map((mode) => (
            <Choice key={mode} on={options.mode === mode} disabled={players > RULES[mode].max} onClick={() => onChange(withMode(options, mode))}>
              <span className="block leading-tight">{MODE_TEXT[mode].name}</span>
              <span className="text-xs font-medium opacity-75">{playersText(mode)} jugadores</span>
            </Choice>
          ))}
        </div>
        <p className="mt-2 min-h-[2.6em] px-1 text-center text-sm leading-snug text-cream/75">{MODE_TEXT[options.mode].text}</p>
      </div>
      <div>
        <div className="mb-1.5 text-sm font-bold text-cream/70">Tablero</div>
        <div className="flex gap-2">
          {RULES[options.mode].sizes.map((n) => (
            <Choice key={n} on={options.n === n} onClick={() => onChange({ ...options, n })}>
              {n}×{n}
            </Choice>
          ))}
        </div>
      </div>
      {RULES[options.mode].rounds && (
        <div>
          <div className="mb-1.5 text-sm font-bold text-cream/70">Rondas que hay que ganar</div>
          <div className="flex gap-2">
            {WINS.map((wins) => (
              <Choice key={wins} on={options.wins === wins} onClick={() => onChange({ ...options, wins })}>
                {wins}
              </Choice>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Lobby({ guest, state, connection, onLeave }: { guest: FriendView | null; state: Snapshot; connection: Connection; onLeave: () => void }) {
  const [editing, setEditing] = useState(false)
  const [invited, setInvited] = useState<string[]>([])
  const { me } = useHome()
  const room = state.room!
  const mine = room.host === state.you
  const host = room.players.find((p) => p.id === room.host)
  const { ready } = room
  const { mode } = room.options
  const here = room.players.filter((p) => p.online).length
  const missing = RULES[mode].min - here
  const humans = room.players.filter((p) => p.bot === null).length
  const addable = mine && RULES[mode].bots && room.players.length < RULES[mode].max
  const [level, setLevel] = useState(() => loadSaved().bots.level)
  const waiting = missing > 1 ? `Faltan ${missing} jugadores` : missing === 1 ? 'Falta un jugador' : 'Tenéis que ser dos contra dos'
  const link = `${location.origin}${location.pathname}#sala=${room.code}`
  const online = state.status === 'online'
  const callable = (me?.friends ?? []).filter((f) => f.state === 'on' && !room.players.some((p) => p.pid === f.pid))

  const invite = (pid: string) => {
    connection.send({ t: 'invite', to: pid })
    setInvited((list) => [...list, pid])
    // Pasado un rato se puede volver a llamar
    window.setTimeout(() => setInvited((list) => list.filter((p) => p !== pid)), 15_000)
  }
  const called = useRef(false)
  useEffect(() => {
    if (!guest || called.current || room.players.length > 1) return
    called.current = true
    invite(guest.pid)
  })

  return (
    <Page
      title="Sala de juego"
      footer={
        <>
          {mine ? (
            <Button variant="primary" disabled={!ready || !online} onClick={() => connection.send({ t: 'start' })}>
              {ready ? 'Empezar' : waiting}
            </Button>
          ) : (
            <p className="py-2 text-center font-medium text-cream/70">Esperando a que {host?.nick ?? 'alguien'} empiece…</p>
          )}
          <Button variant="ghost" onClick={onLeave}>
            Salir
          </Button>
        </>
      }
    >
      {!online && <Offline />}
      <div className="rounded-3xl bg-cream p-4 text-center text-ink">
        <div className="font-bold">Código de la sala</div>
        <div className="mb-3 flex items-center justify-center gap-2">
          <Rays className="h-10 w-8 shrink-0" />
          <span className="select-text pl-[0.12em] font-display text-[44px] font-extrabold leading-tight tracking-[0.12em]">{room.code}</span>
          <Rays flip className="h-10 w-8 shrink-0" />
        </div>
        <div className="flex flex-col">
          <ShareButton name="Invitar" text={`🐱 ¿Echamos un CatDoku? Entra en mi sala (${room.code}):\n${link}`} />
        </div>
      </div>
      <ul className="space-y-2">
        {room.players.map((p) => (
          <li key={p.id} className={`flex items-center gap-3 rounded-2xl bg-panel px-3 py-2 ${p.online ? '' : 'opacity-50'}`}>
            <Cat className="h-10 w-12 shrink-0" fur={PLAYER_COLORS[p.color]} closed={!p.online} />
            <span className="min-w-0 flex-1 truncate text-lg font-bold">{p.nick}</span>
            {p.bot === null ? (
              <span className="text-sm text-cream/75">{label(p, state.you, room.host)}</span>
            ) : mine ? (
              <>
                <button
                  type="button"
                  disabled={!online}
                  aria-label={`${p.nick}: nivel ${BOTS[p.bot].name}. Cambiar`}
                  onClick={() => {
                    const next = (p.bot! + 1) % BOT_LEVELS
                    setLevel(next)
                    connection.send({ t: 'bot', id: p.id, level: next })
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-panel-2 px-2.5 py-2 text-sm font-bold"
                >
                  <Icon name="bot" className="h-5 w-5" /> {BOTS[p.bot].name} <Icon name="swap" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={!online}
                  aria-label={`Quitar a ${p.nick}`}
                  onClick={() => connection.send({ t: 'bot', id: p.id, level: null })}
                  className="flex h-10 w-9 items-center justify-center rounded-xl text-cream/75"
                >
                  <Icon name="close" className="h-5 w-5" />
                </button>
              </>
            ) : (
              <span className="flex items-center gap-1.5 text-sm text-cream/75">
                <Icon name="bot" className="h-5 w-5" /> {BOTS[p.bot].name}
              </span>
            )}
            {p.team !== null && <TeamTag team={p.team} onChange={p.id === state.you && online ? () => connection.send({ t: 'team' }) : undefined} />}
          </li>
        ))}
      </ul>
      {addable && (
        <Button variant="ghost" className="flex w-full items-center justify-center gap-2 !py-2.5 !text-base" disabled={!online} onClick={() => connection.send({ t: 'bot', level })}>
          <Icon name="bot" className="h-6 w-6 text-sun" /> Añadir un bot
        </Button>
      )}
      {humans < room.players.length && (
        <p className="text-center text-sm text-cream/75">Con bots, la partida no cuenta para las estadísticas.</p>
      )}
      {callable.length > 0 && (
        <ul className="space-y-2">
          {callable.map((f) => (
            <Friend key={f.pid} friend={f}>
              <Button className="!px-3 !py-2 !text-base" disabled={!online || invited.includes(f.pid)} onClick={() => invite(f.pid)}>
                {invited.includes(f.pid) ? 'Invitado' : 'Invitar'}
              </Button>
            </Friend>
          ))}
        </ul>
      )}
      {mine && editing ? (
        <OptionsForm
          options={room.options}
          players={humans}
          onChange={(options) => {
            save({ options })
            connection.send({ t: 'options', options })
          }}
        />
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-4">
          <div className="min-w-0 flex-1">
            <div className="font-bold">{describe(room.options)}</div>
            <p className="text-sm leading-snug text-cream/70">{MODE_TEXT[room.options.mode].text}</p>
          </div>
          {mine && (
            <Button className="!px-3 !py-2 !text-base" onClick={() => setEditing(true)}>
              Cambiar
            </Button>
          )}
        </div>
      )}
      <p className="text-center text-sm leading-relaxed text-cream/75">
        Un gato por fila, columna y color, y sin tocarse. Un toque pone una X; dos toques, un gato.{' '}
        {mode === 'coop'
          ? `Al grupo se le perdonan ${LIVES} fallos: con uno más, se pierde.`
          : 'Si fallas, el tablero se queda gris y no puedes jugar en 5 segundos.'}
      </p>
    </Page>
  )
}

function TeamTag({ team, onChange }: { team: number; onChange?: () => void }) {
  const { name, color } = TEAMS[team]
  const style = { color, boxShadow: `inset 0 0 0 2px ${color}` }
  if (!onChange)
    return (
      <span className="w-20 rounded-xl py-1.5 text-center text-sm font-bold opacity-70" style={style}>
        {name}
      </span>
    )
  return (
    <button type="button" aria-label={`Equipo ${name}. Cambiar`} onClick={onChange} className="w-20 rounded-xl py-1.5 text-sm font-bold" style={style}>
      {name} <Icon name="swap" className="inline h-4 w-4" />
    </button>
  )
}

function label(p: PlayerView, you: number, host: number): string {
  if (!p.online) return 'sin conexión'
  return [p.id === you && 'tú', p.id === host && 'anfitrión'].filter(Boolean).join(' · ')
}
