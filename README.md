# CatDokuApp

CatDoku para móvil: una web app (PWA) que se instala desde el navegador y funciona sin conexión. Es la versión móvil del CatDoku para Amstrad CPC (`GlasnostFWK/projects/catdoku`), con sus mismas reglas, con los niveles repartidos en mundos.

## Reglas

- Hay que colocar un gato en cada fila, cada columna y cada región de color. Dos gatos nunca se tocan, tampoco en diagonal.
- Un toque pone o quita una X. Deslizar el dedo pone X en todas las casillas por las que pasa; si se empieza sobre una X, las quita. Los gatos no cambian. Las X son notas del jugador y nunca se comprueban.
- Dos toques, o mantener pulsado, ponen un gato. Un gato no se quita.
- Cada partida tiene una vida. El primer gato equivocado la gasta: deja una X roja y el reloj se para hasta pulsar "Seguir". El segundo gato equivocado termina la partida.
- La pista k de una partida suma k·15 s al reloj. Pedir otra vez la misma pista no cuesta: con ONE lleva a la casilla y con TRIAL pone la X.
- Deshacer quita el último toque o arrastre de X del jugador. Los gatos y las X que pone el juego (gato equivocado, AUTO MARK, pista) no se deshacen.
- Estrellas: 3 sin fallos ni pistas, 2 sin fallos pero con pistas, 1 con un fallo. Los niveles superados se pueden repetir desde el álbum y se guarda lo mejor.
- El límite de tiempo depende del tamaño, como en el CPC: 1000 s (5×5 y 6×6), 1500, 2000, 3000 y 4000 s (10×10 y 11×11).
- Medalla de oro: acabar un nivel en su tiempo de oro o menos. No hace falta para avanzar.
- AUTO MARK ("Auto marcado" en el menú): al poner un gato, tacha su fila, su columna, su región y sus vecinas.

## Tutorial

La primera vez que se abre la app (y desde "Reglas") hay tres lecciones, una por regla: un gato por color, uno por fila y columna, y dos gatos nunca se tocan. En cada una se rompe la regla para ver qué pasa, el juego tacha lo que descarta y se pone después un gato que sí vale. No tiene reloj ni vidas y no cuenta para el progreso. El guion y el tablero están en `src/core/tutorial.ts`. A quien ya tenía progreso no le sale solo.

## Niveles

Son 200, en 10 mundos de 20 que mezclan tamaños. El último de cada mundo es el «jefe».

| Mundo | Nombre | 5×5 | 6×6 | 7×7 | 8×8 | 9×9 | 10×10 | 11×11 |
|---|---|---|---|---|---|---|---|---|
| 1 | El cojín | 10 | 7 | 3 | | | | |
| 2 | El jardín | | 9 | 8 | 3 | | | |
| 3 | La cocina | | 5 | 8 | 6 | 1 | | |
| 4 | El tejado | | 3 | 7 | 7 | 3 | | |
| 5 | El callejón | | 2 | 5 | 7 | 5 | 1 | |
| 6 | La biblioteca | | | 3 | 5 | 6 | 4 | 2 |
| 7 | El puerto | | | 2 | 4 | 4 | 5 | 5 |
| 8 | El bosque | | | 1 | 3 | 4 | 5 | 7 |
| 9 | El desván | | | | 2 | 3 | 4 | 11 |
| 10 | La luna | | | | 1 | 2 | 3 | 14 |

- En cada mundo abierto se pueden jugar los tres primeros sin superar. El mundo k se abre con 30·(k−1) estrellas o al superar entero el anterior. Las reglas están en `src/core/worlds.ts`.
- **Clásicos:** hasta la v1.11 los niveles iban seguidos, y 130 eran de 11×11. Los 91 que no están en los mundos quedan aparte, como un extra.
- **El número de un tablero no cambia nunca:** el progreso de los jugadores va por ese número (1–200, los de antes; desde el 201, los nuevos). El «3-7» que se ve es solo su sitio.
- Dificultad por tamaño: 5×5, T1–T2; 6×6, T2–T3; 7×7, T3; 8×8, T4 de 1 a 10 usos; desde 9×9, T4 con 11 usos o más. Los mundos avanzados llevan lo más difícil de cada tamaño.
- El tiempo de oro sale de cómo razonaría el bot Callejero, con más margen en los tableros grandes: unos 30 s en 5×5, 1 min en 7×7 y 4 min en 11×11.
- `generator/generador_catdoku.py` es una copia del generador de referencia del CPC.
- `generator/gen_levels.py` usa ese generador con semillas fijas y escribe `public/levels.json`: conserva los tableros que ya hay, añade los que falten y reparte los mundos.
- Cada tablero se guarda en `generator/cache/`, que no va al repositorio, así que la generación se puede cortar y retomar.
- `generator/check_levels.py` comprueba cada tablero (solución única, se resuelve por deducción sin adivinar, cumple las reglas y coincide con las métricas guardadas) y el reparto de los mundos.

```sh
python3 generator/gen_levels.py          # genera lo que falte y escribe public/levels.json
python3 generator/check_levels.py        # comprueba todos los tableros
python3 generator/gen_hint_fixtures.py   # casos de prueba de las pistas (tests/fixtures/hints.json)
```

## Reto diario

Un tablero por día, el mismo para todos, según la fecha del móvil. No necesita servidor: `public/daily.json` lleva 104 semanas de tableros desde el lunes 21-12-2026 (reto n.º 1) y al acabarse vuelve a empezar. De lunes a domingo: 6×6, 7×7, 7×7, 8×8, 8×8, 9×9 y 9×9, con la dificultad y el límite de tiempo de su tamaño.

- Si se pierde se puede repetir ese día, pero ya solo vale una estrella. Una vez superado no se repite.
- La racha son los días seguidos superados. Sigue viva hasta que acaba el día de hoy.
- "Compartir" abre el menú del móvil (o copia el texto) con el resultado y la dirección de la web.

```sh
python3 generator/gen_daily.py     # genera lo que falte y escribe public/daily.json
python3 generator/check_daily.py   # comprueba todos los retos
```

No cambies las semillas, la fecha de inicio ni el orden de los retos publicados: cambiaría el de cada día. Para añadir semanas, sube `WEEKS` en `gen_daily.py`.

## Multijugador

Partidas en directo en salas privadas, con un código o un enlace (`#sala=K7PQM`) y sin cuentas:

- **Carrera** (2 a 8 jugadores): cada uno en su tablero. De los rivales se ve cuántos gatos llevan, pero no dónde.
- **Conquista** (2 a 4): un tablero para todos. El gato es de quien lo encuentra primero, y a los demás les sale en gris.
- **Equipos** (4): conquista de dos contra dos. El equipo se elige en la sala.
- **Cooperativo** (2 a 4): un tablero de 8×8 a 11×11 entre todos. Las X se ven en todos los móviles, y el grupo tiene 3 vidas.
- **Maratón** (2 a 8): tableros seguidos contra el reloj, los mismos para todos. Saltarse uno cuesta 5 segundos.
- **Eliminación** (3 a 8): en cada ronda cae el último, hasta que queda uno.

Un gato equivocado deja el tablero gris y sin poder jugar 5 segundos (en Cooperativo cuesta una vida). Menos en Cooperativo y Eliminación, gana la partida quien antes gane 1, 2, 3 o 4 rondas. Los tableros no están entre los niveles ni los retos.

En Carrera, Conquista, Maratón y Eliminación pueden jugar **bots** de cuatro niveles (Gatito, Casero, Callejero y Montés): en solitario, con «Jugar contra bots», o añadidos en la sala de espera. Esas partidas no cuentan para las estadísticas.

Al terminar una partida, el servidor guarda el resultado. En «Estadísticas y compañeros» están las cifras de cada uno, con quién ha jugado y cuánto van; quien tiene la app abierta sale en línea y se le puede invitar. La identidad es una clave al azar en `localStorage` (`catdoku.player`), que se lleva a otro móvil con un código. Todo eso va por `src/net/home.ts`; la partida, por `src/net/connection.ts`.

El servidor es otro proyecto, [LoboPlay](https://github.com/johnlobo/LoboPlay), en `/partidas/catdoku` de la misma web. Es quien valida los gatos; las X no salen del móvil, salvo en Cooperativo. `src/net/protocol.ts` y `src/net/catdoku.ts` son copias de sus ficheros `src/protocol.ts` y `src/games/catdoku/protocol.ts`: se cambian allí y se copian aquí. Al revés, `src/core/hint.ts` es de aquí, y LoboPlay lleva una copia para sus bots.

En desarrollo, `npm run dev` en los dos proyectos. Los tableros se generan con `generator/gen_multi.py`, que los escribe en `../LoboPlay`.

## Música y efectos

Todo se sintetiza en el navegador con Web Audio, con ondas de pulso y ruido como las del chip AY del CPC: no hay ficheros de audio.

- La canción es original: 32 compases de swing (unos 69 s) que se repiten sin corte. Suena en los menús y con la partida parada (gato equivocado, derrota y victoria), y sigue donde se quedó. Las notas están en `src/audio/song.ts`.
- Efectos en la partida: poner y quitar X, gato (un maullido más agudo con cada uno), gato equivocado, pista, victoria, derrota y los últimos 10 segundos. Qué suena en cada cambio lo decide `src/audio/cues.ts`; cómo suena, `src/audio/synth.ts`.
- "Música" y "Sonidos" se activan por separado en el menú.
- Los navegadores no dejan sonar nada hasta el primer toque: al abrir la app, la música empieza con él.

### MIDI y versión para el Amstrad CPC

`music/` tiene la canción y los efectos fuera de la app. Se generan con `npm run music` a partir de `src/audio/song.ts` (la canción) y `music/effects.ts` (los efectos, adaptados a un canal del AY).

| Fichero | Qué es |
|---|---|
| `music/midi/catdoku.mid` | La canción completa, con swing: melodía, acordes, bajo y escobilla |
| `music/midi/catdoku-para-arkos.mid` | La misma, preparada para importarla en Arkos Tracker 3: tres pistas de una voz, sin swing ni escobilla y con las notas en su octava después de importar. PPQ 480: se importa a 240 (una línea por corchea) o a 120 |
| `music/midi/efecto-*.mid` | Los ocho efectos. Los deslizamientos van en pitch bend y el ruido, como charles: son una aproximación |
| `music/cpc/catdoku.aks` | La canción para Arkos Tracker 3 (AY a 1 MHz, 50 Hz): melodía en el canal A, acordes en arpegio y escobilla en el B, bajo en el C. El swing son las velocidades 17 y 10 |
| `music/cpc/catdoku-efectos.aks` | Los ocho efectos, como instrumentos exportables |
| `music/cpc/catdoku_music.s`, `catdoku_sfx.s` | Lo anterior exportado para el reproductor AKG, en sintaxis de `sdasz80` y con las etiquetas del CatDoku de CPC (`audio_songStart`, `audio_sfxSoundEffects`). Ocupan 1039 y 591 bytes |

Orden de los efectos: gato, marca, error, victoria, borrar, pista, reloj y derrota. Arkos los numera desde 1. Los cuatro primeros coinciden con los del CatDoku de CPC.

Los `.s` solo se regeneran si se indica dónde están las herramientas de Arkos Tracker 3 (3.5.1) y el perfil de CPCtelera:

```sh
ARKOS_TOOLS=.../ArkosTracker3/tools ARKOS_PROFILE=.../cpctelera/SDCC_Z80.xml npm run music
```

## Pistas

`src/core/hint.ts` es una traducción, regla a regla, de `generator/hint_model.py`, el modelo de `hint.s` del CPC. Los tests comparan las dos versiones en estados aleatorios de cada tamaño y en partidas enteras resueltas con las propias pistas. Si cambia `levels.json` o el modelo, hay que regenerar `tests/fixtures/hints.json`.

## App de Android

`android/` es una app mínima que carga https://catdoku.dp360.eu en su propio WebView, sin Chrome: así Family Link le cuenta el tiempo aparte. El juego se actualiza solo; el APK únicamente cambia si cambia `android/`.

- Descarga: https://catdoku.dp360.eu/catdoku.apk (`public/catdoku.apk`, compilado y firmado a mano).
- `android/build.sh` lo compila en Docker y lo deja en `public/`. La clave de firma está fuera del repo, en `~/.catdoku`: sin ella no se puede actualizar la app instalada.
- Versión nueva: subir `VERSION_CODE` y `VERSION_NAME` en `build.sh` y `LATEST` en `src/android.ts`. La app instalada avisa en su menú.
- `public/.well-known/assetlinks.json` permite que los enlaces de invitación se abran en la app. Lleva la huella de la clave.

## Desarrollo

```sh
npm install
npm run dev       # servidor de desarrollo
npm test          # pistas (paridad con Python) y reglas de la partida
npm run build     # dist/: app estática con service worker
```

- Stack: React, Vite, TypeScript, Tailwind y `vite-plugin-pwa`.
- `base: './'`: `dist/` funciona en cualquier carpeta del servidor.
- El progreso se guarda en `localStorage` (`catdoku.v1`): niveles superados, el último jugado, récords, estrellas, AUTO MARK, una partida a medias por nivel y los retos diarios.

## Aspecto

Morado oscuro, botones amarillos, tablero en tonos pastel y dos gatos, uno naranja y otro gris.

- Colores y letras: `@theme` en `src/index.css`. Los de las regiones, los gatos y los jugadores, en `src/ui/palette.ts`.
- Ilustraciones: `src/assets/*.webp`, recortadas de las maquetas del diseño y con fondo transparente. El día y las casillas de la semana de los calendarios los pinta la app encima (`src/ui/Week.tsx`).
- La cara del gato (`src/ui/Cat.tsx`) y los iconos (`src/ui/Icon.tsx`) son SVG, para que se vean bien a cualquier tamaño y cambien de color con cada jugador. Los iconos de la app (`public/favicon.svg` y los PNG) llevan esa misma cara.
- Letras: Bitter en títulos y botones, Fira Sans en el texto. Van dentro de la app; licencias en `public/licencia-fuentes.txt`.

## Despliegue

Igual que el resto de apps del servidor: al **publicar una Release** en GitHub, `.github/workflows/release.yml` construye la imagen `ghcr.io/johnlobo/catdokuapp:<tag>` y `:latest` (nginx con `dist/`; ver `Dockerfile` y `nginx.conf`) y la despliega en vps1 por SSH. La clave de despliegue tiene un comando forzado (`~/bin/deploy-app catdokuapp`), así que el servidor siempre hace lo mismo: `docker compose pull` + `up -d` en `~/docker/catdokuapp` (copia de `compose.yml`).

```sh
gh release create v1.0.0 --target main --generate-notes
```

- Web: https://catdoku.dp360.eu (abierta, sin Authelia). La antigua, https://catdoku.vps1.digitalpartners.es, sigue funcionando.
- `nginx.conf`: `index.html`, `sw.js`, el manifest y `levels.json` sin caché, para que las versiones nuevas lleguen; los ficheros de `assets/` llevan hash y se cachean para siempre.
- CI (`ci.yml`): lint, tests y build en cada push a `main`.

## Estructura

- `src/core/`: reglas (`game.ts`), pistas (`hint.ts`), reto diario (`daily.ts`) y tipos. Este código no depende de React.
- `src/audio/`: la canción, los efectos y su reproducción.
- `src/ui/`: pantallas (inicio, ajustes, álbum de niveles, partida, reto diario, multijugador, reglas y tutorial), la barra y su menú (`Shell.tsx`), el tablero táctil y el gato en SVG.
- `src/assets/`: las ilustraciones.
- `src/storage.ts`: el progreso.
- `generator/`: el generador, la comprobación y los casos de prueba de las pistas.

