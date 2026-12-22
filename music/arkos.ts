/** Canciones de Arkos Tracker 3 (.aks: un XML dentro de un ZIP) para el AY del Amstrad CPC. */
import { crc32 } from 'node:zlib'

/** Un paso (1/50 s) de un instrumento. */
export interface Step {
  volume: number
  /** Suena el tono; si no, solo ruido o silencio. */
  tone: boolean
  noise?: number
  /** Periodo fijo del AY; sin él, el de la nota tocada. */
  period?: number
  /** Desvío del periodo respecto al de la nota. */
  detune?: number
}

export interface Instrument {
  name: string
  steps: Step[]
  /** Paso al que vuelve al acabar; sin él, calla. */
  loop?: number
  /** Se exporta como efecto de sonido. */
  sfx?: boolean
}

export interface Cell {
  line: number
  note: number
  instrument: number
  arpeggio?: number
}

export interface Pattern {
  /** Tres pistas: canales A, B y C. */
  tracks: Cell[][]
  height: number
}

export interface ArkosSong {
  title: string
  comment: string
  instruments: Instrument[]
  /** Semitonos de cada arpegio, uno por paso. */
  arpeggios: { name: string; values: number[] }[]
  patterns: Pattern[]
  /** Patrones que suenan, en orden. */
  positions: number[]
  /** Velocidad de cada línea, repetida: con dos valores distintos hay swing. */
  speeds: number[]
}

/** La nota MIDI es también el número de nota de Arkos menos 12. */
export const arkosNote = (pitch: number) => pitch - 12

/** Periodo del AY a 1 MHz. */
export const ayPeriod = (pitch: number) => Math.round(1_000_000 / (16 * 440 * 2 ** ((pitch - 69) / 12)))

/** Fecha fija: el mismo contenido da siempre el mismo fichero. */
const DATE_MS = Date.UTC(2026, 11, 22)
const GRAY = 4286611584

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function stepXml(s: Step): string {
  return `<cell><volume>${s.volume}</volume><noise>${s.noise ?? 0}</noise><primaryPeriod>${s.period ?? 0}</primaryPeriod><primaryArpeggioNoteInOctave>0</primaryArpeggioNoteInOctave><primaryArpeggioOctave>0</primaryArpeggioOctave><primaryPitch>${s.detune ?? 0}</primaryPitch><link>${s.tone ? 'softwareOnly' : 'noSoftwareNoHardware'}</link><ratio>4</ratio><hardwareEnvelope>8</hardwareEnvelope><secondaryPeriod>0</secondaryPeriod><secondaryArpeggioNoteInOctave>0</secondaryArpeggioNoteInOctave><secondaryArpeggioOctave>0</secondaryArpeggioOctave><secondaryPitch>0</secondaryPitch><isRetrig>false</isRetrig></cell>`
}

function instrumentXml(i: Instrument, speed: number): string {
  return `<instrument><name>${escape(i.name)}</name><colorArgb>4290822336</colorArgb><type>psg</type><speed>${speed}</speed><isRetrig>false</isRetrig><loopStartIndex>${i.loop ?? 0}</loopStartIndex><endIndex>${i.steps.length - 1}</endIndex><isLooping>${i.loop !== undefined}</isLooping><isSfxExported>${!!i.sfx}</isSfxExported><cells>
${i.steps.map(stepXml).join('\n')}
</cells></instrument>`
}

function expressionXml(name: string, arpeggio: boolean, values: number[]): string {
  return `<expression><name>${escape(name)}</name><isArpeggio>${arpeggio}</isArpeggio><speed>0</speed><shift>0</shift><loopStartIndex>0</loopStartIndex><endIndex>${values.length - 1}</endIndex><values>${values.map((v) => `<value>${v}</value>`).join('')}</values></expression>`
}

function cellXml(c: Cell): string {
  const effect =
    c.arpeggio === undefined
      ? ''
      : `<effect><index>0</index><name>arpeggioTable</name><logicalValue>${c.arpeggio}</logicalValue></effect>`
  return `<cell><index>${c.line}</index><note>${c.note}</note><instrument>${c.instrument}</instrument>${effect}</cell>`
}

export function songXml(song: ArkosSong): string {
  // Las pistas iguales se comparten: ocupan menos en el CPC
  const tracks: string[] = []
  const trackIndex = (cells: Cell[]) => {
    const xml = cells.map(cellXml).join('\n')
    const found = tracks.indexOf(xml)
    return found >= 0 ? found : tracks.push(xml) - 1
  }
  const patterns = song.patterns.map((p) => p.tracks.map(trackIndex))
  const longest = Math.max(...song.patterns.map((p) => p.height))
  const speedCells = Array.from({ length: longest }, (_, line) => ({ line, speed: song.speeds[line % song.speeds.length] }))
    .filter(({ line, speed }) => line === 0 || speed !== song.speeds[(line - 1) % song.speeds.length])
    .map(({ line, speed }) => `<cell><index>${line}</index><value>${speed}</value></cell>`)
  const index = (tag: string, k: number) => `<${tag}><trackIndex>${k}</trackIndex></${tag}>`

  return `<?xml version="1.0" encoding="UTF-8"?>

<song xmlns:aks="https://www.julien-nevo.com/arkostracker/ArkosTrackerSong" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="https://www.julien-nevo.com/arkostracker/schema/at3">
<formatVersion>3.0</formatVersion>
<title>${escape(song.title)}</title>
<author>CatDokuApp</author>
<composer>CatDokuApp</composer>
<comment>${escape(song.comment)}</comment>
<creationDateMs>${DATE_MS}</creationDateMs>
<modificationDateMs>${DATE_MS}</modificationDateMs>
<instruments>
${instrumentXml({ name: 'Empty', steps: [{ volume: 0, tone: false }], loop: 0 }, 255)}
${song.instruments.map((i) => instrumentXml(i, 0)).join('\n')}
</instruments>
<arpeggios>
${expressionXml('Default', true, [0])}
${song.arpeggios.map((a) => expressionXml(a.name, true, a.values)).join('\n')}
</arpeggios>
<pitches>
${expressionXml('Default', false, [0])}
</pitches>
<subsongs><subsong>
<title>Main</title>
<initialSpeed>${song.speeds[0]}</initialSpeed>
<digiChannel>1</digiChannel>
<highlightSpacing>${song.speeds.length > 1 ? 8 : 4}</highlightSpacing>
<secondaryHighlight>4</secondaryHighlight>
<loopStartPosition>0</loopStartPosition>
<endPosition>${song.positions.length - 1}</endPosition>
<replayFrequencyHz>50</replayFrequencyHz>
<psgs><psg><type>ay</type><frequencyHz>1000000</frequencyHz><referenceFrequencyHz>440</referenceFrequencyHz><samplePlayerFrequencyHz>11025</samplePlayerFrequencyHz><mixingOutput>ABC</mixingOutput></psg></psgs>
<tracks>
${tracks.map((xml, k) => `<track><index>${k}</index>\n${xml}\n</track>`).join('\n')}
</tracks>
<speedTracks><speedTrack><index>0</index>${speedCells.join('')}</speedTrack></speedTracks>
<eventTracks/>
<positions>
${song.positions.map((k) => `<position><patternIndex>${k}</patternIndex><height>${song.patterns[k].height}</height><markerName></markerName><markerColor>4282400896</markerColor><transpositions/></position>`).join('\n')}
</positions>
<patterns>
${patterns.map((t) => `<pattern>${t.map((k) => index('trackIndexes', k)).join('')}${index('speedTrackIndex', 0)}${index('eventTrackIndex', 0)}<colorArgb>${GRAY}</colorArgb></pattern>`).join('\n')}
</patterns>
</subsong></subsongs>
</song>
`
}

/** Un ZIP con un solo fichero, sin comprimir. */
export function zipOne(name: string, content: string): Buffer {
  const data = Buffer.from(content, 'utf8')
  const file = Buffer.from(name, 'latin1')
  const date = ((2026 - 1980) << 9) | (12 << 5) | 22
  const common = Buffer.alloc(26)
  common.writeUInt16LE(20, 0) // versión necesaria
  common.writeUInt16LE(date, 8)
  common.writeUInt32LE(crc32(data), 10)
  common.writeUInt32LE(data.length, 14)
  common.writeUInt32LE(data.length, 18)
  common.writeUInt16LE(file.length, 22)
  const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, file, data])
  const central = Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, Buffer.alloc(14), file])
  const end = Buffer.alloc(22)
  end.write('PK\x05\x06', 'latin1')
  end.writeUInt16LE(1, 8)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(central.length, 12)
  end.writeUInt32LE(local.length, 16)
  return Buffer.concat([local, central, end])
}
