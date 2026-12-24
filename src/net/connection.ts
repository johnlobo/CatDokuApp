/**
 * La conexión con el servidor de partidas (LoboPlay). Si se corta, vuelve sola
 * al mismo sitio con el secreto que dio el servidor al entrar.
 */
import type { MatchView, Move, Options, Wrong } from './catdoku'
import { PROTOCOL, type ClientMessage, type ErrorCode, type RoomView, type ServerMessage } from './protocol'

export type Room = RoomView<Options, MatchView>
type Incoming = ServerMessage<Options, MatchView, Wrong>
type Outgoing = ClientMessage<Options, Move>

export interface Seat {
  code: string
  token: string
}

export type Problem = ErrorCode | 'offline'

export interface Snapshot {
  status: 'idle' | 'connecting' | 'online' | 'retrying'
  you: number
  room: Room | null
  /** performance.now() al recibir la sala: sus `left` y `blocked` cuentan desde aquí. */
  at: number
  /** Por qué se ha acabado. */
  problem: Problem | null
}

const IDLE: Snapshot = { status: 'idle', you: 0, room: null, at: 0, problem: null }

const PING_MS = 10_000
/** Sin noticias en este tiempo, la conexión está muerta aunque nadie lo diga. */
const SILENCE_MS = 16_000
const CONNECT_MS = 8000
/** Lo que se sigue intentando: algo más de lo que el servidor guarda el sitio. */
const GIVE_UP_MS = 75_000

export class Connection {
  private snapshot = IDLE
  private ws: WebSocket | null = null
  private seat: Seat | null = null
  private listeners = new Set<() => void>()
  private timer = 0
  private pinger = 0
  private lostAt = 0
  private heard = 0
  private readonly url: string
  private readonly onSeat: (seat: Seat | null) => void
  private readonly onWrong: (event: Wrong) => void

  constructor(url: string, onSeat: (seat: Seat | null) => void, onWrong: (event: Wrong) => void) {
    this.url = url
    this.onSeat = onSeat
    this.onWrong = onWrong
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get = () => this.snapshot

  /** Con `bots`, los niveles de los rivales: se empieza sin sala de espera. */
  create(nick: string, options: Options, key: string, bots?: number[]): void {
    this.enter({ t: 'create', v: PROTOCOL, nick, options, key, bots })
  }

  join(code: string, nick: string, key: string): void {
    this.enter({ t: 'join', v: PROTOCOL, code, nick, key })
  }

  /** Vuelve a una partida de antes de cerrar la app. */
  resume(seat: Seat): void {
    this.enter({ t: 'resume', v: PROTOCOL, ...seat })
  }

  send(message: Outgoing): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message))
  }

  /** Salir a propósito: el servidor libera el sitio. */
  leave(): void {
    this.send({ t: 'leave' })
    this.end(null)
  }

  /** El móvil vuelve a la app: no esperar al siguiente intento. */
  wake(): void {
    if (this.snapshot.status === 'retrying') {
      window.clearTimeout(this.timer)
      this.retry()
    } else if (this.snapshot.status === 'online') {
      const asked = performance.now()
      this.send({ t: 'ping' })
      window.setTimeout(() => {
        if (this.snapshot.status === 'online' && this.heard < asked) this.lost()
      }, 3000)
    }
  }

  /** Cierra sin avisar a nadie: la pantalla se va, pero el sitio se guarda. */
  dispose(): void {
    this.drop()
    window.clearTimeout(this.timer)
    this.snapshot = IDLE
  }

  private update(change: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...change }
    for (const listener of this.listeners) listener()
  }

  private enter(first: Outgoing): void {
    window.clearTimeout(this.timer)
    this.seat = null
    this.update({ ...IDLE, status: 'connecting' })
    this.connect(first, () => this.end('offline'))
  }

  private drop(): void {
    window.clearInterval(this.pinger)
    const ws = this.ws
    this.ws = null
    ws?.close()
  }

  private connect(first: Outgoing, failed: () => void): void {
    this.drop()
    const ws = new WebSocket(this.url)
    this.ws = ws
    this.heard = performance.now()
    const slow = window.setTimeout(() => {
      if (this.ws === ws && this.snapshot.status !== 'online') failed()
    }, CONNECT_MS)
    ws.onopen = () => {
      if (this.ws === ws) ws.send(JSON.stringify(first))
    }
    ws.onmessage = (event) => {
      if (this.ws !== ws) return
      this.heard = performance.now()
      this.receive(JSON.parse(String(event.data)) as Incoming)
    }
    ws.onclose = () => {
      window.clearTimeout(slow)
      if (this.ws !== ws) return
      if (this.snapshot.status === 'online') this.lost()
      else failed()
    }
    this.pinger = window.setInterval(() => {
      if (this.snapshot.status !== 'online') return
      if (performance.now() - this.heard > SILENCE_MS) this.lost()
      else this.send({ t: 'ping' })
    }, PING_MS)
  }

  private receive(message: Incoming): void {
    if (message.t === 'joined') {
      this.seat = { code: message.code, token: message.token }
      this.onSeat(this.seat)
      this.update({ status: 'online', you: message.you })
    } else if (message.t === 'room') this.update({ room: message.room, at: performance.now() })
    else if (message.t === 'event') this.onWrong(message.event)
    else if (message.t === 'error') this.end(message.error)
  }

  private lost(): void {
    this.lostAt = performance.now()
    this.update({ status: 'retrying' })
    this.retry()
  }

  private retry(): void {
    if (!this.seat) return this.end('offline')
    const wait = Math.min(4000, 500 + (performance.now() - this.lostAt) / 4)
    this.connect({ t: 'resume', v: PROTOCOL, ...this.seat }, () => {
      this.drop()
      if (performance.now() - this.lostAt > GIVE_UP_MS) return this.end('offline')
      window.clearTimeout(this.timer)
      this.timer = window.setTimeout(() => this.retry(), wait)
    })
  }

  private end(problem: Problem | null): void {
    window.clearTimeout(this.timer)
    this.drop()
    this.seat = null
    // Sin cobertura el sitio puede seguir ahí: se intentará al volver a entrar
    if (problem !== 'offline' && problem !== 'replaced') this.onSeat(null)
    this.update({ ...IDLE, problem })
  }
}
