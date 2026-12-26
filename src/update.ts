import { useEffect, useState } from 'react'

const CHECK_EVERY = 60 * 60_000

/**
 * Pone la versión nueva sin tener que cerrar la app. El service worker la descarga por su
 * cuenta, pero solo al cargar la página, y la app de Android puede pasar días sin cargarla:
 * se mira también al volver a ella y cada hora. Se recarga solo cuando `idle` es cierto,
 * para no cortar una partida.
 */
export function useAppUpdate(idle: boolean): void {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const worker = navigator.serviceWorker
    if (!worker) return
    // En la primera visita también cambia, pero la página ya es la de esa versión
    let installed = worker.controller !== null
    const changed = () => {
      if (installed) setReady(true)
      installed = true
    }
    const check = () => {
      if (document.visibilityState !== 'visible') return
      // Sin conexión falla: ya se mirará la próxima vez
      worker.getRegistration().then((r) => r?.update()).catch(() => {})
    }
    worker.addEventListener('controllerchange', changed)
    document.addEventListener('visibilitychange', check)
    const id = window.setInterval(check, CHECK_EVERY)
    return () => {
      worker.removeEventListener('controllerchange', changed)
      document.removeEventListener('visibilitychange', check)
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    if (ready && idle) location.reload()
  }, [ready, idle])
}
