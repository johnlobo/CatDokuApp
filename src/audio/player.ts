/**
 * Reproduce la música y los efectos. Los navegadores no dejan sonar nada hasta
 * que se toca la pantalla: el primer toque enciende el audio.
 */
import { useEffect } from 'react'
import { playSfx, renderSong, type Sfx } from './synth'

const MUSIC_VOLUME = 0.5
const SFX_VOLUME = 0.8
const FADE_OUT = 0.25
const FADE_IN = 0.6

const options = { music: true, sound: true }
/** Quién quiere música ahora mismo (un menú, una partida parada). */
const wanted = new Set<symbol>()

let ctx: AudioContext | null = null
let musicBus: GainNode
let sfxBus: GainNode
let song: AudioBuffer | null = null
let rendering = false
let playing: { source: AudioBufferSourceNode; startedAt: number; offset: number } | null = null
/** Por dónde va la canción, en segundos: al volver sigue donde se quedó. */
let position = 0
/** Hasta cuándo suena el último efecto: la música espera a que acabe. */
let busyUntil = 0
let queued = false

function create(): AudioContext {
  const context = new AudioContext()
  // Limitador: varios efectos a la vez no saturan
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -6
  limiter.ratio.value = 12
  limiter.connect(context.destination)
  musicBus = context.createGain()
  musicBus.gain.value = 0
  musicBus.connect(limiter)
  sfxBus = context.createGain()
  sfxBus.gain.value = SFX_VOLUME
  sfxBus.connect(limiter)
  return context
}

function unlock(): void {
  if (!options.music && !options.sound) return
  try {
    if (!ctx) {
      // iOS: mezclarse con la música que ya esté sonando y respetar el modo silencio
      const session = (navigator as { audioSession?: { type: string } }).audioSession
      if (session) session.type = 'ambient'
      ctx = create()
    }
    if (ctx.state !== 'running' && document.visibilityState === 'visible') void ctx.resume().then(sync, () => {})
    sync()
  } catch {
    // sin Web Audio el juego sigue, en silencio
  }
}

function startMusic(context: AudioContext, buffer: AudioBuffer): void {
  const t = Math.max(context.currentTime, busyUntil)
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(musicBus)
  source.start(t, position)
  musicBus.gain.cancelScheduledValues(context.currentTime)
  musicBus.gain.setValueAtTime(0, context.currentTime)
  musicBus.gain.setValueAtTime(0, t)
  musicBus.gain.linearRampToValueAtTime(MUSIC_VOLUME, t + FADE_IN)
  playing = { source, startedAt: t, offset: position }
}

function stopMusic(context: AudioContext, buffer: AudioBuffer): void {
  const now = context.currentTime
  const { source, startedAt, offset } = playing!
  position = (offset + Math.max(0, now - startedAt)) % buffer.duration
  const level = musicBus.gain.value
  musicBus.gain.cancelScheduledValues(now)
  musicBus.gain.setValueAtTime(level, now)
  musicBus.gain.linearRampToValueAtTime(0, now + FADE_OUT)
  source.stop(now + FADE_OUT)
  playing = null
}

function sync(): void {
  if (!ctx) return
  const on = options.music && wanted.size > 0
  if (on && !song) {
    if (rendering) return
    rendering = true
    renderSong().then(
      (buffer) => {
        song = buffer
        sync()
      },
      () => {}, // sin canción, pero con efectos
    )
    return
  }
  if (!song) return
  if (on && !playing) startMusic(ctx, song)
  else if (!on && playing) stopMusic(ctx, song)
}

/** Al cambiar de pantalla una deja de querer música y otra empieza: se decide después. */
function syncSoon(): void {
  if (queued) return
  queued = true
  window.setTimeout(() => {
    queued = false
    sync()
  }, 0)
}

export function setAudioOptions(music: boolean, sound: boolean): void {
  const turnedOn = (music && !options.music) || (sound && !options.sound)
  options.music = music
  options.sound = sound
  // El toque que lo enciende también vale para activar el audio
  if (turnedOn) unlock()
  syncSoon()
}

export function sfx(name: Sfx, count?: number): void {
  if (!options.sound || !ctx || ctx.state !== 'running') return
  busyUntil = ctx.currentTime + playSfx(ctx, sfxBus, name, ctx.currentTime, count)
}

/** Pide música mientras `active` sea cierto y la pantalla siga abierta. */
export function useMusic(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const token = Symbol('música')
    wanted.add(token)
    syncSoon()
    return () => {
      wanted.delete(token)
      syncSoon()
    }
  }, [active])
}

/** Escucha los toques que encienden el audio y lo calla al salir de la app. */
export function useAudioUnlock(): void {
  useEffect(() => {
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const
    const visibility = () => {
      if (!ctx) return
      if (document.visibilityState === 'hidden') void ctx.suspend().catch(() => {})
      else unlock()
    }
    for (const name of events) window.addEventListener(name, unlock, true)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      for (const name of events) window.removeEventListener(name, unlock, true)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
}
