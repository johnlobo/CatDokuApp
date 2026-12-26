/**
 * La app de Android (carpeta `android/`) carga esta misma web. El juego se actualiza solo;
 * esto es para avisar cuando cambia la propia app, que hay que instalar a mano.
 */
interface Bridge {
  /** Desde la 1.0: el VERSION_CODE instalado. La de prueba (0.1) no lo tiene. */
  version?: () => number
  /** Abre la descarga en el navegador del móvil. */
  update?: () => void
}

declare global {
  interface Window {
    CatDokuAndroid?: Bridge
  }
}

/** El VERSION_CODE de `public/catdoku.apk`; un test comprueba que coincide con `android/build.sh`. */
export const LATEST = 2
export const APK_URL = 'https://catdoku.dp360.eu/catdoku.apk'

export type AppState = 'none' | 'web' | 'old' | 'current'

/** `none`: no es Android. `web`: Android, pero en el navegador. */
export function appState(bridge: Bridge | undefined, userAgent: string): AppState {
  if (bridge) return (bridge.version?.() ?? 1) < LATEST ? 'old' : 'current'
  return /Android/.test(userAgent) ? 'web' : 'none'
}

export const currentApp = () => appState(window.CatDokuAndroid, navigator.userAgent)

const HIDDEN = 'catdoku.app-oculta'

/** Si ya se ha ocultado en la portada de la web el aviso de que existe la app. */
export function offerHidden(): boolean {
  try {
    return localStorage.getItem(HIDDEN) !== null
  } catch {
    return false
  }
}

export function hideOffer(): void {
  try {
    localStorage.setItem(HIDDEN, '1')
  } catch {
    // sin almacenamiento, vuelve a salir la próxima vez
  }
}
