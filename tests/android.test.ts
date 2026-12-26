import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APK_URL, appState, LATEST } from '../src/android'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

describe('app de Android', () => {
  it('la web conoce la versión que se compila', () => {
    expect(read('android/build.sh')).toContain(`VERSION_CODE=${LATEST}\n`)
  })

  it('distingue navegador, app vieja y app al día', () => {
    const phone = 'Mozilla/5.0 (Linux; Android 15)'
    expect(appState(undefined, 'Mozilla/5.0 (iPhone)')).toBe('none')
    expect(appState(undefined, phone)).toBe('web')
    expect(appState({}, phone)).toBe('old') // la de prueba no dice su versión
    expect(appState({ version: () => LATEST - 1 }, phone)).toBe('old')
    expect(appState({ version: () => LATEST }, phone)).toBe('current')
  })

  it('el APK y el permiso para abrir los enlaces están en la web', () => {
    expect(existsSync(new URL(`../public${new URL(APK_URL).pathname}`, import.meta.url))).toBe(true)
    const [link] = JSON.parse(read('public/.well-known/assetlinks.json'))
    expect(link.target.package_name).toBe('eu.dp360.catdoku')
    expect(link.target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
  })
})
