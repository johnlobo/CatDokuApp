#!/usr/bin/env python3
"""Genera los 200 niveles de CatDokuApp en public/levels.json.

Los tableros salen de generador_catdoku.py (copia del de catdoku para CPC, que
es la implementación de referencia del compendio), con semillas fijas, así que
el resultado es reproducible. Cada tablero tiene solución única y se resuelve
por deducción (técnicas T1..T4, sin adivinar).

Tramos (se juegan en orden; cada nivel desbloquea el siguiente):

    tramo 1   10 niveles  5x5    T1-T2
    tramo 2   10 niveles  6x6    T2-T3
    tramo 3   10 niveles  7x7    T3
    tramo 4   10 niveles  8x8    T4, 1-10 usos
    tramo 5   10 niveles  9x9    T4, 11+ usos
    tramo 6   20 niveles 10x10   T4, 11+ usos
    tramo 7   40 niveles 11x11   T4, 11+ usos
    tramo 8   90 niveles 11x11   "maestro": los de más usos de T4

Cada tamaño se genera en una reserva (pool) mayor que lo que se usa, se ordena
de más fácil a más difícil (usos de T4, técnica, pasos) y se toman niveles
repartidos por toda la curva. Los 11x11 son una sola reserva de 220: los 90
más difíciles forman el tramo maestro y los 40 del tramo 7 se reparten entre
los 130 restantes.

Generar es lento (sobre todo 11x11, varias horas). Cada tablero se guarda en
generator/cache/ en cuanto termina, así que el proceso se puede cortar y
retomar: los tableros ya hechos no se repiten.

    python3 generator/gen_levels.py            # genera lo que falte y escribe levels.json
    python3 generator/gen_levels.py --jobs 6   # procesos en paralelo (por defecto, todos los núcleos)
    python3 generator/gen_levels.py --only 5 6 # solo esos tamaños de reserva (para probar)
    python3 generator/gen_levels.py --draft    # levels.json con los tramos ya completos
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
POOLS = {5: 20, 6: 20, 7: 20, 8: 20, 9: 20, 10: 30, 11: 220}

# Tramos: (número, nombre, n, cuántos, límite de tiempo en segundos).
# Los límites son los del CPC: EASY 1000, MEDIUM 1500, HARD 2000,
# EXPERT 3000, MASTER 4000.
TIERS = [
    (1, "Iniciación", 5, 10, 1000),
    (2, "Fácil", 6, 10, 1000),
    (3, "Medio", 7, 10, 1500),
    (4, "Difícil", 8, 10, 2000),
    (5, "Experto", 9, 10, 3000),
    (6, "Master", 10, 20, 4000),
    (7, "Master", 11, 40, 4000),
    (8, "Maestro", 11, 90, 4000),
]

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


def assemble(draft=False):
    """Escribe levels.json. Con draft, solo los tramos cuya reserva está completa."""
    pools = {}
    for n, size in POOLS.items():
        paths = [cache_path(n, i) for i in range(size)]
        if draft and not all(os.path.exists(p) for p in paths):
            continue
        boards = []
        for path in paths:
            with open(path) as f:
                boards.append(json.load(f))
        pools[n] = sorted(boards, key=difficulty_key)

    chosen = {}
    for number, _, n, count, _ in TIERS:
        if n != 11 and n in pools:
            chosen[number] = spread(pools[n], count)
    if 11 in pools:
        master = TIERS[-1][3]
        chosen[8] = pools[11][-master:]
        chosen[7] = spread(pools[11][:-master], TIERS[6][3])

    levels = []
    tiers = []
    for number, name, n, count, limit in TIERS:
        if number not in chosen:
            print(f"  tramo {number} ({n}x{n}): reserva incompleta, se omite (borrador)")
            continue
        group = chosen[number]
        assert len(group) == count, (number, len(group))
        tiers.append(dict(tier=number, name=name, n=n, count=count, timeLimit=limit,
                          firstLevel=len(levels) + 1))
        for board in group:
            m = board["metricas"]
            levels.append(dict(
                level=len(levels) + 1,
                tier=number,
                n=n,
                regions=board["regiones"],
                solution=board["solucion"],
                technique=m["tier_min"],
                t4=m["t4"],
                steps=m["pasos"],
                source=board["id"],
            ))
        t4 = [b["metricas"]["t4"] for b in group]
        print(f"  tramo {number} ({n}x{n}): {count} niveles, usos de T4 {t4[0]}..{t4[-1]}")

    data = dict(version=1, hintCostSeconds=HINT_COST_SECONDS, lives=LIVES,
                tiers=tiers, levels=levels)
    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w") as f:
        json.dump(data, f, separators=(",", ":"), ensure_ascii=False)
        f.write("\n")
    print(f"{len(levels)} niveles en {os.path.relpath(OUTPUT_PATH, ROOT)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--jobs", type=int, default=os.cpu_count())
    parser.add_argument("--only", type=int, nargs="*", help="tamaños de reserva a generar")
    parser.add_argument("--draft", action="store_true",
                        help="no genera: escribe levels.json con los tramos ya completos")
    args = parser.parse_args()
    if args.draft:
        assemble(draft=True)
        return 0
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
