#!/usr/bin/env python3
"""Genera los niveles de CatDokuApp y sus mundos en public/levels.json.

Los tableros salen de generador_catdoku.py (copia del de catdoku para CPC, que
es la implementación de referencia del compendio), con semillas fijas, así que
el resultado es reproducible. Cada tablero tiene solución única y se resuelve
por deducción (técnicas T1..T4, sin adivinar).

Un tablero publicado conserva su número para siempre: el progreso de los
jugadores (estrellas, récords y partidas a medias) va por número. Los 1..200 son
los niveles seguidos que había hasta la v1.11. Este programa nunca los cambia:
lee levels.json, le añade los tableros que falten y vuelve a repartir los mundos.

Los mundos son 10, de 20 niveles, y mezclan tamaños según MIX. Cada tamaño se
ordena de más fácil a más difícil y se reparte en ese orden, así que los mundos
avanzados llevan lo más difícil de cada uno. El último nivel es el "jefe". Los
11x11 que no caben en los mundos quedan en "classics".

    python3 generator/gen_levels.py            # genera lo que falte y escribe levels.json
    python3 generator/gen_levels.py --jobs 6   # procesos en paralelo (por defecto, todos los núcleos)
    python3 generator/gen_levels.py --only 6 7 # solo genera esos tamaños
"""

import argparse
import importlib.util
import json
import os
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
GENERATOR = os.path.join(HERE, "generador_catdoku.py")
CACHE_DIR = os.path.join(HERE, "cache")
OUTPUT_PATH = os.path.join(ROOT, "public", "levels.json")
sys.path.insert(0, HERE)
import hint_model  # noqa: E402

# Bandas de catdoku (las mismas que el juego de CPC): técnica mínima que
# necesita el tablero, usos de T4 y pasos / n^2.
BANDS = {
    5: dict(band=1, tier=(1, 2), t4=(0, 0), pasos=(0.00, 1.00)),
    6: dict(band=2, tier=(2, 3), t4=(0, 0), pasos=(0.00, 1.00)),
    7: dict(band=3, tier=(3, 3), t4=(0, 0), pasos=(0.00, 1.00)),
    8: dict(band=4, tier=(4, 4), t4=(1, 10), pasos=(0.30, 1.00)),
    9: dict(band=5, tier=(4, 4), t4=(11, 99), pasos=(0.50, 1.00)),
    10: dict(band=6, tier=(4, 4), t4=(11, 999), pasos=(0.00, 1.00)),
    11: dict(band=7, tier=(4, 4), t4=(11, 999), pasos=(0.00, 1.00)),
}

# Reserva por tamaño: cuántos tableros se generan.
POOLS = {5: 20, 6: 36, 7: 46, 8: 48, 9: 38, 10: 30, 11: 220}

# Límite de tiempo por tamaño, en segundos: los del CPC.
LIMITS = {5: 1000, 6: 1000, 7: 1500, 8: 2000, 9: 3000, 10: 4000, 11: 4000}

# Mundos: nombre y cuántos tableros de cada tamaño, de 5x5 a 11x11.
MIX = [
    ("El cojín", (10, 7, 3, 0, 0, 0, 0)),
    ("El jardín", (0, 9, 8, 3, 0, 0, 0)),
    ("La cocina", (0, 5, 8, 6, 1, 0, 0)),
    ("El tejado", (0, 3, 7, 7, 3, 0, 0)),
    ("El callejón", (0, 2, 5, 7, 5, 1, 0)),
    ("La biblioteca", (0, 0, 3, 5, 6, 4, 2)),
    ("El puerto", (0, 0, 2, 4, 4, 5, 5)),
    ("El bosque", (0, 0, 1, 3, 4, 5, 7)),
    ("El desván", (0, 0, 0, 2, 3, 4, 11)),
    ("La luna", (0, 0, 0, 1, 2, 3, 14)),
]
WORLD = 20
STARS_PER_WORLD = 30           # el mundo k se abre con 30·(k-1) estrellas, o al acabar el anterior

# Tiempo de oro: lo que tardaría el bot Callejero de LoboPlay (bot.ts), sin azar ni
# fallos, y con más margen cuanto más pasa el tablero de 7x7, donde sale un minuto.
GOLD_PACE = 3.2

LARGE = {10, 11}               # partición reparada en vez de muestreo con rechazo
LARGE_ATTEMPTS = 20000
LARGE_MOVES = 200
RETRIES = 20
HINT_COST_SECONDS = 15         # la pista k de una partida suma k * 15 s
LIVES = 1                      # el primer gato equivocado gasta la vida; el segundo termina


def load_generator():
    spec = importlib.util.spec_from_file_location("generador_catdoku", GENERATOR)
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


def fits(m, n):
    band = BANDS[n]
    return (m.n == n
            and band["tier"][0] <= m.tier_min <= band["tier"][1]
            and band["t4"][0] <= m.t4 <= band["t4"][1]
            and band["pasos"][0] <= m.pasos / (m.n * m.n) <= band["pasos"][1])


def repair_partition(gen, n, rng):
    """Una partición de solución única para una solución al azar, o None."""
    sol = gen.generar_solucion(n, rng)
    reg = gen.particion_bosque(n, sol, rng)
    if not gen._validar_estructura(n, reg, sol):
        return None
    intended = {(sol[c], c) for c in range(n)}
    for _ in range(LARGE_MOVES):
        others = [s for s in gen.enumerar_soluciones(n, reg, limite=2) if set(s) != intended]
        if not others:
            break
        cells = [(r, c) for r, c in others[0] if (r, c) not in intended]
        rng.shuffle(cells)
        for r, c in cells:
            region = reg[r][c]
            rest = gen._celdas_de(n, reg, region) - {(r, c)}
            targets = sorted({reg[rr][cc] for rr, cc in gen.vecinos4(r, c, n)} - {region})
            if len(rest) < 2 or not targets or not gen.conectada(rest, n):
                continue
            reg[r][c] = rng.choice(targets)
            break
        else:
            return None
    else:
        return None
    sizes = [len(gen._celdas_de(n, reg, k)) for k in range(n)]
    if min(sizes) < 2 or max(sizes) > gen.TOPE_REGION * n:
        return None
    if not gen._validar_estructura(n, reg, sol) or gen.contar_soluciones(n, reg, limite=2) != 1:
        return None
    return reg, sol


def generate_board(job):
    """Un tablero de tamaño n con la semilla dada."""
    n, index, seed = job
    gen = load_generator()
    band = BANDS[n]["band"]
    gen.NIVELES.setdefault(band, dict(nombre=f"n{n}", n=(n, n), tier=(4, 4), pasos=(0.0, 1.0)))
    if n in LARGE:
        rng = random.Random(seed)
        for attempt in range(1, LARGE_ATTEMPTS + 1):
            found = repair_partition(gen, n, rng)
            if found is None:
                continue
            reg, sol = found
            m = gen.medir(n, reg, sol, band)
            if fits(m, n):
                return job, gen.empaquetar(n, reg, sol, band, m, attempt)
        raise RuntimeError(f"sin tablero {n}x{n} con la semilla {seed}")
    gen.encaja = lambda m, nivel: fits(m, n)
    for retry in range(RETRIES):
        try:
            board = gen.generar_tablero(band, random.Random(seed + retry * 1_000_003), n=n,
                                        max_intentos=5000)
            return job, board
        except RuntimeError:
            continue
    raise RuntimeError(f"sin tablero {n}x{n} con la semilla {seed}")


def cache_path(n, index):
    return os.path.join(CACHE_DIR, f"n{n:02d}-{index:03d}.json")


def difficulty_key(board):
    m = board["metricas"]
    return (m["t4"], m["tier_min"], m["pasos"], board["id"])


def spread(items, count):
    """count elementos repartidos por toda la lista (conserva el orden)."""
    if count >= len(items):
        return list(items)
    return [items[(i * len(items)) // count] for i in range(count)]


def level_key(level):
    return (level["t4"], level["technique"], level["steps"], level["source"])


def gold_time(level):
    """Segundos del tiempo de oro, de 5 en 5."""
    n = level["n"]
    grid = [g for row in level["regions"] for g in row]
    cats = [tuple(c) for c in level["solution"]]
    marks = [0] * (n * n)
    total, work = GOLD_PACE, 0.0
    while True:
        found = hint_model.hint(n, grid, cats, marks)
        kind, _, _, extra = found
        if kind == hint_model.NONE:
            break
        if kind == hint_model.ONE:
            total += 2 * (work + 1) ** 0.35 * GOLD_PACE * n / 7 * max(1, n / 7)
            work = 0.0
        elif kind == hint_model.RULED:
            work += 0.2
        else:
            work += 0.5 + 0.5 * extra[0] if kind == hint_model.FIT else 2.5
        hint_model.apply(n, grid, marks, found)
    return max(5, round(total / 5) * 5)


def new_level(board):
    m = board["metricas"]
    return dict(n=board["n"] if "n" in board else len(board["regiones"]), regions=board["regiones"],
                solution=board["solucion"], technique=m["tier_min"], t4=m["t4"], steps=m["pasos"],
                source=board["id"])


def arrange(levels, first):
    """El orden dentro de un mundo: el jefe al final y, antes, cuatro tandas de fácil
    a difícil. El primer mundo sube sin más."""
    levels = sorted(levels, key=lambda lv: (lv["n"], level_key(lv)))
    boss = levels.pop()
    if not first:
        levels = [lv for k in range(4) for lv in levels[k::4]]
    return levels + [boss]


def assemble():
    with open(OUTPUT_PATH) as f:
        published = json.load(f)["levels"]
    levels = [{k: lv[k] for k in ("level", "n", "regions", "solution", "technique", "t4", "steps", "source")}
              for lv in published]
    used = {json.dumps(lv["regions"]) for lv in levels}
    sizes = sorted(LIMITS)
    chosen, classics = {}, []
    for k, n in enumerate(sizes):
        need = sum(mix[k] for _, mix in MIX)
        have = sorted((lv for lv in levels if lv["n"] == n), key=level_key)
        if len(have) > need:
            picked = spread(have, need)
            classics += [lv for lv in have if lv not in picked]
        else:
            fresh = []
            for i in range(POOLS[n]):
                with open(cache_path(n, i)) as f:
                    lv = new_level(json.load(f))
                if json.dumps(lv["regions"]) not in used:
                    fresh.append(lv)
            fresh = spread(sorted(fresh, key=level_key), need - len(have))
            assert len(have) + len(fresh) == need, (n, len(have), len(fresh), need)
            for lv in fresh:
                levels.append(dict(level=len(levels) + 1, **lv))
                have.append(levels[-1])
            picked = sorted(have, key=level_key)
        chosen[n] = picked

    worlds = []
    for w, (name, mix) in enumerate(MIX):
        assert sum(mix) == WORLD, name
        group = [lv for k, n in enumerate(sizes) for lv in [chosen[n].pop(0) for _ in range(mix[k])]]
        worlds.append(dict(name=name, stars=w * STARS_PER_WORLD,
                           levels=[lv["level"] for lv in arrange(group, w == 0)]))
    with ProcessPoolExecutor() as pool:
        for lv, gold in zip(levels, pool.map(gold_time, levels)):
            lv["gold"] = gold

    data = dict(version=2, hintCostSeconds=HINT_COST_SECONDS, lives=LIVES, limits=LIMITS, worlds=worlds,
                classics=[lv["level"] for lv in classics], levels=levels)
    with open(OUTPUT_PATH, "w") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
        f.write("\n")
    print(f"{len(worlds)} mundos y {len(classics)} clásicos: {len(levels)} tableros en {os.path.relpath(OUTPUT_PATH, ROOT)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--jobs", type=int, default=os.cpu_count())
    parser.add_argument("--only", type=int, nargs="*", help="tamaños de reserva a generar")
    args = parser.parse_args()
    os.makedirs(CACHE_DIR, exist_ok=True)

    jobs = []
    for n, size in POOLS.items():
        if args.only and n not in args.only:
            continue
        for i in range(size):
            if not os.path.exists(cache_path(n, i)):
                jobs.append((n, i, n * 100_000 + i * 1000 + 7))
    # los grandes primero: son los que marcan la duración total
    jobs.sort(key=lambda job: -job[0])
    print(f"{len(jobs)} tableros por generar con {args.jobs} procesos", flush=True)

    start = time.time()
    failed = 0
    if jobs:
        with ProcessPoolExecutor(max_workers=args.jobs) as pool:
            futures = [pool.submit(generate_board, job) for job in jobs]
            for done, future in enumerate(as_completed(futures), 1):
                try:
                    (n, i, _), board = future.result()
                except RuntimeError as error:
                    failed += 1
                    print(f"  ERROR: {error}", flush=True)
                    continue
                tmp = cache_path(n, i) + ".tmp"
                with open(tmp, "w") as f:
                    json.dump(board, f)
                os.replace(tmp, cache_path(n, i))
                elapsed = time.time() - start
                print(f"  [{done}/{len(jobs)}] {n}x{n} #{i} T4={board['metricas']['t4']} "
                      f"({elapsed / 60:.1f} min)", flush=True)
    if failed:
        sys.exit(f"{failed} tableros fallaron")
    if args.only:
        return 0
    assemble()
    return 0


if __name__ == "__main__":
    sys.exit(main())
