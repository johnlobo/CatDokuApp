/**
 * Escribe la canción y los efectos en MIDI (music/midi/) y en formato de Arkos
 * Tracker 3 para el Amstrad CPC (music/cpc/). La partitura es la de la app
 * (src/audio/song.ts); los efectos, los de effects.ts.
 *
 *     npm run music
 *
 * Con las herramientas de Arkos Tracker 3 escribe además el código para CPCtelera
 * (sdasz80), con las etiquetas que usa el CatDoku de CPC:
 *
 *     ARKOS_TOOLS=<carpeta tools> ARKOS_PROFILE=<SDCC_Z80.xml> npm run music
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { musicFiles } from './files.ts'

const HERE = new URL('.', import.meta.url)

function write(path: string, data: Buffer): void {
  writeFileSync(new URL(path, HERE), data)
  console.log(`music/${path}  ${data.length} bytes`)
}

for (const dir of ['midi', 'cpc']) mkdirSync(new URL(dir, HERE), { recursive: true })
for (const [path, data] of Object.entries(musicFiles())) write(path, data)

const { ARKOS_TOOLS, ARKOS_PROFILE } = process.env

/** Exporta un .aks a código de sdasz80, con sus etiquetas públicas y sin las de Disark. */
function exportSource(tool: string, input: string, output: string, module: string, prefix: string, entry: string): void {
  const dir = mkdtempSync(join(tmpdir(), 'catdoku-'))
  try {
    const raw = join(dir, 'out.s')
    const args = ['--customSourceProfileFile', ARKOS_PROFILE!, '--labelPrefix', prefix, fileURLToPath(new URL(input, HERE)), raw]
    execFileSync(join(ARKOS_TOOLS!, tool), args)
    const source = readFileSync(raw, 'latin1')
      .replace(/^\w*Disark\w*:\r?\n/gm, '')
      .replace(new RegExp(`^${entry}:`, 'm'), `${entry}::`)
      .replace(/(\r?\n){3,}/g, '\n\n')
    const head = `.module ${module}\n;; Generado por music/build.ts (CatDokuApp) con ${tool} de Arkos Tracker 3. No editar.\n`
    write(output, Buffer.from(head + source, 'latin1'))
  } finally {
    rmSync(dir, { recursive: true })
  }
}

if (ARKOS_TOOLS && ARKOS_PROFILE) {
  exportSource('SongToAkg', 'cpc/catdoku.aks', 'cpc/catdoku_music.s', 'catdoku_music', 'audio_song', 'audio_songStart')
  exportSource('SongToSoundEffects', 'cpc/catdoku-efectos.aks', 'cpc/catdoku_sfx.s', 'catdoku_sfx', 'audio_sfx', 'audio_sfxSoundEffects')
}
