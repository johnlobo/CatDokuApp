/**
 * La conexión que está abierta mientras se usa la app: trae las estadísticas,
 * los compañeros y las invitaciones. Aparte de la de la partida (connection.ts).
 * Quien nunca ha entrado en el multijugador no tiene clave, y no se conecta.
 */
import type { Options } from './catdoku'
import { PROTOCOL, type FriendView, type HomeMessage, type ServerMessage, type Stats } from './protocol'

const KEY = 'catdoku.player'

export interface Me {
  pid: string | null
  stats: Stats
  friends: FriendView[]
}

export interface Invite {
  pid: string
  nick: string
  code: string
  options: Options
}

export interface HomeState {
  online: boolean
  hidden: boolean
  /** Lo último que se sabe, aunque ahora no haya conexión. */
  me: Me | null
  invite: Invite | null
  /** Código para otro móvil, y hasta cuándo vale (Date.now()). */
  link: { code: string; until: number } | null
  claim: 'waiting' | 'ok' | 'bad' | null
}

interface Player {
  key: string
  hidden: boolean
}

export function parsePlayer(raw: string | null): Player | null {
  try {
    const data = JSON.parse(raw ?? 'null') as Partial<Player> | null
    return typeof data?.key === 'string' && /^[\w-]{43}$/.test(data.key) ? { key: data.key, hidden: data.hidden === true } : null
  } catch {
    return null
  }
}

function load(): Player | null {
  try {
    return parsePlayer(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

function store(player: Player | null): void {
  try {
    if (player) localStorage.setItem(KEY, JSON.stringify(player))
    else localStorage.removeItem(KEY)
  } catch {
    // sin permiso para guardar: se juega, pero no se recuerda quién es
  }
}

function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

const PING_MS = 20_000
const SILENCE_MS = 45_000
const INVITE_MS = 60_000

export function serverUrl(): string {
  const url = new URL('partidas/catdoku', location.origin + location.pathname)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.href
}

export class Home {
  private player = load()
  private state: HomeState = { online: false, hidden: this.player?.hidden ?? false, me: null, invite: null, link: null, claim: null }
  private listeners = new Set<() => void>()
  private ws: WebSocket | null = null
  private timer = 0
  private pinger = 0
  private inviteTimer = 0
  private tries = 0
  private heard = 0
  private running = false
  private pendingClaim: string | null = null
  /** La sala a la que se ha dicho que sí: se entra sin preguntar más. */
  accepted: string | null = null

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  get = () => this.state

  /** Con la app a la vista. Devuelve cómo pararla. */
  run(): () => void {
    this.running = true
    const visibility = () => (document.visibilityState === 'visible' ? this.connect() : this.drop())
    const back = () => this.connect()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('online', back)
    visibility()
    return () => {
      this.running = false
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('online', back)
      this.drop()
    }
  }

  /** La clave de este móvil. Se crea la primera vez que hace falta. */
  key(): string {
    if (!this.player) {
      this.player = { key: newKey(), hidden: this.state.hidden }
      store(this.player)
    }
    return this.player.key
  }

  /** Acaba de entrar en una sala: el servidor ya lo conoce. */
  joined(): void {
    this.accepted = null
    this.update({ invite: null })
    if (this.state.online) this.hello()
    else this.connect()
  }

  setHidden(hidden: boolean): void {
    this.update({ hidden })
    if (!this.player) return
    this.player = { ...this.player, hidden }
    store(this.player)
    if (this.state.online) this.hello()
  }

  remove(pid: string): void {
    this.send({ t: 'remove', pid })
  }

  askLink(): void {
    this.send({ t: 'link' })
  }

  claim(code: string): void {
    this.key()
    this.update({ claim: 'waiting' })
    if (this.state.online) this.send({ t: 'claim', code })
    else {
      this.pendingClaim = code
      this.connect()
    }
  }

  wipe(): void {
    this.send({ t: 'wipe' })
  }

  dismiss(): void {
    window.clearTimeout(this.inviteTimer)
    this.update({ invite: null })
  }

  private update(change: Partial<HomeState>): void {
    this.state = { ...this.state, ...change }
    for (const listener of this.listeners) listener()
  }

  private send(message: HomeMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message))
  }

  private hello(): void {
    if (this.player) this.send({ t: 'hello', v: PROTOCOL, ...this.player })
  }

  private drop(): void {
    window.clearTimeout(this.timer)
    window.clearInterval(this.pinger)
    const ws = this.ws
    this.ws = null
    ws?.close()
    if (this.state.online) this.update({ online: false })
  }

  private connect(): void {
    if (!this.running || !this.player || document.visibilityState !== 'visible') return
    this.drop()
    const ws = new WebSocket(serverUrl())
    this.ws = ws
    this.heard = performance.now()
    ws.onopen = () => {
      if (this.ws === ws) this.hello()
    }
    ws.onmessage = (event) => {
      if (this.ws !== ws) return
      this.heard = performance.now()
      this.receive(JSON.parse(String(event.data)) as ServerMessage<Options>)
    }
    ws.onclose = () => {
      if (this.ws === ws) this.retry()
    }
    this.pinger = window.setInterval(() => {
      if (performance.now() - this.heard > SILENCE_MS) this.retry()
      else this.send({ t: 'ping' })
    }, PING_MS)
  }

  private retry(): void {
    this.drop()
    if (this.state.claim === 'waiting') {
      this.pendingClaim = null
      this.update({ claim: null })
    }
    const wait = Math.min(60_000, 2000 * 2 ** this.tries++)
    this.timer = window.setTimeout(() => this.connect(), wait * (0.5 + Math.random() / 2))
  }

  private receive(message: ServerMessage<Options>): void {
    if (message.t === 'me') {
      this.tries = 0
      this.update({ online: true, me: { pid: message.pid, stats: message.stats, friends: message.friends } })
      if (this.pendingClaim) this.send({ t: 'claim', code: this.pendingClaim })
      this.pendingClaim = null
    } else if (message.t === 'invite') {
      window.clearTimeout(this.inviteTimer)
      this.inviteTimer = window.setTimeout(() => this.dismiss(), INVITE_MS)
      this.update({ invite: { pid: message.pid, nick: message.nick, code: message.code, options: message.options } })
    } else if (message.t === 'link') this.update({ link: { code: message.code, until: Date.now() + message.left } })
    else if (message.t === 'claimed') this.update({ claim: message.ok ? 'ok' : 'bad' })
    else if (message.t === 'wiped') {
      this.player = null
      store(null)
      this.drop()
      this.update({ me: null, link: null, claim: null, hidden: false })
    } else if (message.t === 'error' && message.error === 'version') this.drop()
  }
}

export const home = new Home()
