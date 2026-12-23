#!/usr/bin/env python3
"""Genera los tableros del reto diario en public/daily.json.

Son WEEKS semanas de siete tableros. El primero es el del lunes START y la
dificultad sube durante la semana: 6x6 el lunes, 7x7 martes y miércoles, 8x8
jueves y viernes, 9x9 el fin de semana. Cuando se acaban, la app vuelve a
empezar por el primero.

Usa el mismo generador y las mismas bandas que los niveles (gen_levels.py), con
otras semillas: solución única y resoluble sin adivinar. Tarda unos minutos;
cada tablero se guarda en generator/cache/ y no se repite al retomar.

NO cambies START, SEED_BASE ni el orden de una lista ya publicada: cambiaría el
reto de cada día. Para tener más semanas, sube WEEKS: las nuevas van al final.

Formato de cada tablero, [n, regiones, solución]: las regiones son n*n dígitos,
por filas; la solución es la fila del gato de cada columna.

    python3 generator/gen_daily.py --jobs 4
"""

import argparse
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from gen_levels import CACHE_DIR, difficulty_key, generate_board  # noqa: E402

OUTPUT = os.path.join(ROOT, "public", "daily.json")
START = "2026-12-21"            # lunes: reto n.º 1
WEEKS = 104
WEEK = [6, 7, 7, 8, 8, 9, 9]    # tamaño de cada día, de lunes a domingo
SEED_BASE = 50_000_000          # lejos de las semillas de los niveles


def cache_path(n, index):
    return os.path.join(CACHE_DIR, f"daily-n{n:02d}-{index:03d}.json")


# En 11×11 las regiones y las filas llegan a 10, que se escribe "a"
DIGITS = "0123456789a"


def pack_regions(regions):
    return "".join(DIGITS[g] for row in regions for g in row)


def pack_board(board):
    n = board["n"]
    rows = {c: r for r, c in board["solucion"]}
    return [n, pack_regions(board["regiones"]), "".join(DIGITS[rows[c]] for c in range(n))]


def assemble():
    boards = []
    for week in range(WEEKS):
        for n in sorted(set(WEEK)):
            count = WEEK.count(n)
            group = []
            for i in range(week * count, (week + 1) * count):
                with open(cache_path(n, i)) as f:
                    group.append(json.load(f))
            # dos días del mismo tamaño: primero el más fácil
            boards += [pack_board(b) for b in sorted(group, key=difficulty_key)]
    with open(OUTPUT, "w") as f:
        f.write('{"version":1,"start":"%s","boards":[\n' % START)
        f.write(",\n".join(json.dumps(b, separators=(",", ":")) for b in boards))
        f.write("\n]}\n")
    print(f"{len(boards)} retos en {os.path.relpath(OUTPUT, ROOT)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--jobs", type=int, default=os.cpu_count())
    args = parser.parse_args()
    os.makedirs(CACHE_DIR, exist_ok=True)
    jobs = [(n, i, SEED_BASE + n * 100_000 + i * 1000)
            for n in sorted(set(WEEK), reverse=True)
            for i in range(WEEKS * WEEK.count(n)) if not os.path.exists(cache_path(n, i))]
    print(f"{len(jobs)} tableros por generar con {args.jobs} procesos", flush=True)
    failed = 0
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        for done, future in enumerate(as_completed([pool.submit(generate_board, j) for j in jobs]), 1):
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
            if done % 25 == 0:
                print(f"  {done}/{len(jobs)}", flush=True)
    if failed:
        sys.exit(f"{failed} tableros fallaron")
    assemble()


if __name__ == "__main__":
    main()
