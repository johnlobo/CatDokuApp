/** Los dos gatos de CatDoku. */
export const FUR = { orange: '#f8982d', grey: '#8d8089' }

/** Colores de las regiones: pastel, y bien distintos entre sí aunque se junten los once. */
export const REGION_COLORS = [
  '#fee35f', // amarillo
  '#cfa0f2', // lila
  '#ff9fc6', // rosa
  '#8fcbff', // azul
  '#aee88a', // verde
  '#ffb067', // melocotón
  '#5fd3c0', // turquesa
  '#f4716f', // coral
  '#8f86ee', // añil
  '#fff3df', // crema
  '#c0a184', // canela
]

/** El gato de cada jugador. Sin grises: en conquista son los gatos de los rivales. */
export const PLAYER_COLORS = ['#f8982d', '#4fa8f5', '#f47fc2', '#5cc765', '#fbd83f', '#a67af2', '#e8504f', '#38c9c0']

/** Papel y gato de cada mundo; el primero es el de los clásicos. */
export const WORLD_LOOKS: { paper: string; fur: string }[] = [
  { paper: '#c0a184', fur: FUR.grey },
  { paper: '#fee35f', fur: FUR.orange },
  { paper: '#aee88a', fur: '#f47fc2' },
  { paper: '#ffb067', fur: '#fff3df' },
  { paper: '#f4716f', fur: FUR.grey },
  { paper: '#cfa0f2', fur: '#fbd83f' },
  { paper: '#fff3df', fur: '#c0a184' },
  { paper: '#8fcbff', fur: FUR.orange },
  { paper: '#5fd3c0', fur: '#e8504f' },
  { paper: '#ff9fc6', fur: '#a67af2' },
  { paper: '#8f86ee', fur: '#fbd83f' },
]

/** Color de la X y de los puntos sobre una región. */
export const INK = '#3b0937'
