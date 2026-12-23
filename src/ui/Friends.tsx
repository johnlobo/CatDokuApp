import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { sfx } from '../audio/player'
import { RULES } from '../net/catdoku'
import { home, type HomeState } from '../net/home'
import { LINK_LENGTH, parseCode, type FriendView } from '../net/protocol'
import { Cat } from './Cat'
import { Button, Dialog, formatTime } from './common'
import { describe, MODE_TEXT } from './modes'

export function useHome(): HomeState {
  return useSyncExternalStore(home.subscribe, home.get)
}

/** «Beto está en línea», o cuántos. Null si no hay nadie. */
export function onlineText(friends: FriendView[]): string | null {
  const here = friends.filter((f) => f.state !== 'off')
  if (!here.length) return null
  return here.length === 1 ? `${here[0].nick} está en línea` : `${here.length} compañeros en línea`
}

const STATE = { on: 'en línea', busy: 'en una partida', off: 'desconectado' }
const DOT = { on: 'bg-[#3ecf5e]', busy: 'bg-cpc-orange', off: 'bg-white/25' }

export function Friend({ friend, children }: { friend: FriendView; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-panel px-3 py-2">
      <span className={`h-3 w-3 shrink-0 rounded-full ${DOT[friend.state]}`} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-lg font-bold">{friend.nick}</span>
        <span className="text-sm text-white/60">
          {STATE[friend.state]} · <Versus friend={friend} />
        </span>
      </span>
      {children}
    </li>
  )
}

/** Tus victorias y las suyas. */
export function Versus({ friend }: { friend: FriendView }) {
  return (
    <span className="whitespace-nowrap font-bold tabular-nums text-cpc-yellow" aria-label={`tú ${friend.won}, ${friend.nick} ${friend.lost}`}>
      {friend.won} – {friend.lost}
    </span>
  )
}

/** Aviso de invitación, encima de cualquier pantalla. */
export function InviteBanner() {
  const { invite } = useHome()
  const code = invite?.code
  useEffect(() => {
    if (!code) return
    sfx('hint')
    navigator.vibrate?.([60, 60, 60])
  }, [code])
  if (!invite) return null
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-30 p-3 pt-[max(12px,env(safe-area-inset-top))]">
      <div className="fade-up mx-auto max-w-md rounded-2xl bg-panel-2 p-3 shadow-2xl ring-2 ring-cpc-yellow">
        <div className="flex items-center gap-3">
          <Cat className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate font-extrabold">{invite.nick} te invita a jugar</div>
            <div className="text-sm text-white/70">{describe(invite.options)}</div>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button className="flex-1 !py-2 !text-base" variant="ghost" onClick={() => home.dismiss()}>
            Ahora no
          </Button>
          <Button
            className="flex-1 !py-2 !text-base"
            variant="primary"
            onClick={() => {
              home.accepted = invite.code
              home.dismiss()
              location.hash = `sala=${invite.code}`
            }}
          >
            Entrar
          </Button>
        </div>
      </div>
    </div>
  )
}

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)} %` : '—')

function Figure({ name, value }: { name: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-panel px-2 py-3 text-center">
      <div className="text-2xl font-black tabular-nums text-cpc-yellow">{value}</div>
      <div className="text-xs font-semibold leading-tight text-white/65">{name}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-1.5 text-sm font-bold text-white/70">{title}</h2>
      {children}
    </section>
  )
}

export function StatsPage() {
  const { me, online, hidden } = useHome()
  const [removing, setRemoving] = useState<FriendView | null>(null)
  const stats = me?.stats
  return (
    <>
      {!stats?.played ? (
        <p className="rounded-2xl bg-panel p-4 text-center text-white/75">
          {me || online ? 'Aquí saldrán tus partidas en cuanto termines la primera.' : 'Aquí saldrán tus partidas multijugador. Hace falta conexión para verlas.'}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Figure name="partidas" value={stats.played} />
            <Figure name="ganadas" value={stats.won} />
            <Figure name="victorias" value={percent(stats.won, stats.played)} />
            <Figure name="racha" value={stats.streak} />
            <Figure name="mejor racha" value={stats.bestStreak} />
            <Figure name="rondas ganadas" value={`${stats.roundsWon}/${stats.rounds}`} />
            <Figure name="gatos" value={stats.score} />
            <Figure name="fallos" value={stats.misses} />
            <Figure name="aciertos" value={percent(stats.score, stats.score + stats.misses)} />
          </div>
          <Section title="Por modo">
            <ul className="space-y-2">
              {stats.modes.map((m) => (
                <li key={m.mode} className="flex justify-between rounded-2xl bg-panel px-4 py-2.5 font-bold">
                  {MODE_TEXT[m.mode as keyof typeof MODE_TEXT]?.name ?? m.mode}
                  <span className="font-semibold tabular-nums text-white/70">
                    {m.won} de {m.played} ganadas
                  </span>
                </li>
              ))}
            </ul>
          </Section>
          {stats.best.length > 0 && (
            <Section title="Mejor tiempo completando un tablero">
              <div className="grid grid-cols-4 gap-2">
                {RULES.race.sizes.map((n) => {
                  const best = stats.best.find((b) => b.size === n)
                  return <Figure key={n} name={`${n}×${n}`} value={<span className="text-xl">{best ? formatTime(best.ms / 1000) : '—'}</span>} />
                })}
              </div>
            </Section>
          )}
        </>
      )}

      {!!me?.friends.length && (
        <Section title="Compañeros (tú – el otro)">
          <ul className="space-y-2">
            {me.friends.map((f) => (
              <Friend key={f.pid} friend={f}>
                <button
                  type="button"
                  disabled={!online}
                  aria-label={`Quitar a ${f.nick}`}
                  onClick={() => setRemoving(f)}
                  className="h-10 w-10 rounded-xl text-xl text-white/50 active:bg-white/5"
                >
                  ×
                </button>
              </Friend>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Privacidad">
        <button
          type="button"
          role="switch"
          aria-checked={hidden}
          onClick={() => home.setHidden(!hidden)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-panel px-4 py-3 text-left"
        >
          <span className="leading-tight">
            <span className="block font-bold">Aparecer desconectado</span>
            <span className="text-sm text-white/60">Nadie te ve en línea ni puede invitarte.</span>
          </span>
          <span className={`font-bold ${hidden ? 'text-cpc-yellow' : 'text-white/60'}`}>{hidden ? 'Sí' : 'No'}</span>
        </button>
      </Section>
      <Transfer />
      {me?.pid && <Wipe online={online} />}

      {removing && (
        <Dialog title={`¿Quitar a ${removing.nick}?`} tone="red">
          <p className="mb-5 text-white/80">Dejáis de veros en la lista los dos. Si volvéis a jugar juntos, vuelve a salir.</p>
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              onClick={() => {
                home.remove(removing.pid)
                setRemoving(null)
              }}
            >
              Quitar
            </Button>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** Seguir siendo el mismo en otro móvil (o en la otra dirección de la app). */
function Transfer() {
  const { me, online, link, claim } = useHome()
  const [code, setCode] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!link) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [link])
  const wanted = parseCode(code, LINK_LENGTH)
  const left = link ? (link.until - now) / 1000 : 0
  return (
    <Section title="Cambiar de móvil">
      <div className="space-y-3 rounded-2xl bg-panel p-4">
        {me?.pid &&
          (link && left > 0 ? (
            <div className="text-center">
              <div className="select-text text-3xl font-black tracking-[0.12em] text-cpc-yellow">
                {link.code.slice(0, 4)} {link.code.slice(4)}
              </div>
              <p className="mt-1 text-sm leading-snug text-white/70">
                Escríbelo en el otro móvil. Vale una vez, durante {formatTime(left)}. No se lo des a nadie: quien lo use jugará como tú.
              </p>
            </div>
          ) : (
            <Button className="w-full !py-2.5 !text-base" disabled={!online} onClick={() => home.askLink()}>
              Crear un código para otro móvil
            </Button>
          ))}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (wanted) home.claim(wanted)
          }}
        >
          <input
            aria-label="Código del otro móvil"
            className="min-w-0 flex-1 rounded-xl bg-ink px-3 py-2 text-center text-lg font-bold uppercase tracking-widest outline-none ring-1 ring-white/20 placeholder:text-sm placeholder:font-semibold placeholder:normal-case placeholder:tracking-normal placeholder:text-white/45 focus:ring-2 focus:ring-cpc-yellow"
            value={code}
            maxLength={LINK_LENGTH + 2}
            placeholder="Código del otro móvil"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button className="!px-4 !py-2 !text-base" disabled={!wanted || claim === 'waiting'} onClick={() => wanted && home.claim(wanted)}>
            Usar
          </Button>
        </form>
        {claim === 'ok' && <p role="status" className="text-center text-sm font-bold text-[#3ecf5e]">Hecho: ya eres el mismo jugador en los dos.</p>}
        {claim === 'bad' && <p role="alert" className="text-center text-sm font-bold text-[#ff8a8d]">Ese código no vale o ha caducado.</p>}
      </div>
    </Section>
  )
}

function Wipe({ online }: { online: boolean }) {
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <p className="text-center text-xs leading-relaxed text-white/55">
        El servidor guarda tu apodo y tus resultados. Se borran solos si no juegas en un año.
      </p>
      <button
        type="button"
        disabled={!online}
        onClick={() => setConfirm(true)}
        className="w-full py-2 text-sm font-semibold text-white/60 disabled:opacity-40"
      >
        Borrar mis datos del multijugador
      </button>
      {confirm && (
        <Dialog title="¿Borrar tus datos?" tone="red">
          <p className="mb-5 text-white/80">Se borran del servidor tu apodo, tus resultados y tus compañeros. No se puede deshacer. En las copias de seguridad siguen hasta 7 días más.</p>
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              onClick={() => {
                home.wipe()
                setConfirm(false)
              }}
            >
              Borrar
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
