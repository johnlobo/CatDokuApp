/**
 * Colores de las regiones: los del tablero del juego de CPC (fc_region_pens),
 * en su orden, con los valores RGB de la paleta del Amstrad.
 */
export const REGION_COLORS = [
  '#008080', // verde azulado
  '#8000ff', // violeta
  '#ff80ff', // rosa
  '#800000', // rojo oscuro
  '#ff8000', // naranja
  '#808000', // oliva
  '#00ff80', // verde mar
  '#80ffff', // cian pastel
  '#ff0000', // rojo
  '#80ff00', // lima
  '#8080ff', // azul pastel
]

/** El gato de cada jugador. Sin grises: en conquista son los gatos de los rivales. */
export const PLAYER_COLORS = ['#ff8000', '#3da5ff', '#ff6fc0', '#3ecf5e', '#ffd60a', '#b57bff', '#ff4b4b', '#2bd9d9']

function luminance(hex: string): number {
  const v = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255)
  const [r, g, b] = v.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Color de la X y de los puntos sobre una región: oscuro en las claras, blanco en las oscuras. */
export function inkOn(hex: string): string {
  return luminance(hex) > 0.35 ? 'rgba(20, 12, 30, 0.72)' : 'rgba(255, 255, 255, 0.9)'
}
