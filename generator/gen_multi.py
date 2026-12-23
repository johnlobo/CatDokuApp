#!/usr/bin/env python3
"""Genera los tableros de las partidas multijugador (proyecto LoboPlay).

COUNTS[n] tableros de cada tamaño n, con el generador y las bandas de los niveles
(gen_levels.py) y otras semillas: solución única y resoluble sin adivinar. No
están entre los niveles ni entre los retos, para que nadie los conozca, y por
eso el fichero va en el repo del servidor y no en public/. Cada tablero se guarda en
generator/cache/ y no se repite al retomar.

El formato de cada tablero es el de los retos (gen_daily.py).

    python3 generator/gen_multi.py --jobs 4
    python3 generator/gen_multi.py --check
"""

import argparse
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from check_daily import check  # noqa: E402
from gen_daily import pack_board, pack_regions  # noqa: E402
from gen_levels import CACHE_DIR, generate_board  # noqa: E402

OUTPUT = os.path.join(os.path.dirname(ROOT), "LoboPlay", "src", "games", "catdoku", "boards.json")
# Tableros de cada tamaño. Los de 10 y 11 son solo para el modo cooperativo.
COUNTS = {6: 100, 7: 100, 8: 100, 9: 100, 10: 24, 11: 24}
SEED_BASE = 60_000_000          # lejos de las semillas de niveles y retos


def cache_path(n, index):
    return os.path.join(CACHE_DIR, f"multi-n{n:02d}-{index:03d}.json")


def assemble():
    boards = []
    for n, count in COUNTS.items():
        for i in range(count):
            with open(cache_path(n, i)) as f:
                boards.append(pack_board(json.load(f)))
    with open(OUTPUT, "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(b, separators=(",", ":")) for b in boards) + "\n]\n")
    print(f"{len(boards)} tableros en {os.path.relpath(OUTPUT, ROOT)}")


def check_all():
    with open(OUTPUT) as f:
        boards = json.load(f)
    with open(os.path.join(ROOT, "public", "daily.json")) as f:
        known = [b[1] for b in json.load(f)["boards"]]
    with open(os.path.join(ROOT, "public", "levels.json")) as f:
        known += [pack_regions(lv["regions"]) for lv in json.load(f)["levels"]]
    failures = []
    if [b[0] for b in boards] != [n for n, count in COUNTS.items() for _ in range(count)]:
        failures.append("faltan tableros de algún tamaño")
    if len(set(known + [b[1] for b in boards])) != len(known) + len(boards):
        failures.append("hay tableros repetidos (o que están en los niveles o los retos)")
    with ProcessPoolExecutor(max_workers=4) as pool:
        for number, errors in pool.map(check, enumerate(boards, 1), chunksize=8):
            failures += [f"tablero {number}: {e}" for e in errors]
    if failures:
        sys.exit("\n".join(failures))
    print(f"ok: {len(boards)} tableros")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--jobs", type=int, default=os.cpu_count())
    parser.add_argument("--check", action="store_true", help="comprueba el fichero")
    args = parser.parse_args()
    if args.check:
        return check_all()
    os.makedirs(CACHE_DIR, exist_ok=True)
    jobs = [(n, i, SEED_BASE + n * 100_000 + i * 1000)
            for n in sorted(COUNTS, reverse=True) for i in range(COUNTS[n]) if not os.path.exists(cache_path(n, i))]
    print(f"{len(jobs)} tableros por generar con {args.jobs} procesos", flush=True)
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        for done, future in enumerate(as_completed([pool.submit(generate_board, j) for j in jobs]), 1):
            (n, i, _), board = future.result()
            tmp = cache_path(n, i) + ".tmp"
            with open(tmp, "w") as f:
                json.dump(board, f)
            os.replace(tmp, cache_path(n, i))
            if done % 25 == 0:
                print(f"  {done}/{len(jobs)}", flush=True)
    assemble()


if __name__ == "__main__":
    main()
