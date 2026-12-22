#!/usr/bin/env python3
"""Comprueba public/daily.json: solución única, se resuelve por deducción, cumple
las reglas y la banda de su tamaño, el tamaño es el de su día de la semana y no
hay tableros repetidos (tampoco con los 200 niveles).

    python3 generator/check_daily.py
"""

import datetime
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from check_levels import rules_ok  # noqa: E402
from gen_daily import WEEK, WEEKS  # noqa: E402
from gen_levels import fits, load_generator  # noqa: E402


def check(item):
    number, (n, regions, solution) = item
    gen = load_generator()
    reg = [[int(g) for g in regions[r * n:(r + 1) * n]] for r in range(n)]
    sol = [int(r) for r in solution]
    cats = [(r, c) for c, r in enumerate(sol)]
    errors = []
    problem = rules_ok(dict(n=n, regions=reg, solution=cats))
    if problem:
        errors.append(problem)
    if gen.contar_soluciones(n, reg, limite=2) != 1:
        errors.append("no tiene solución única")
    res = gen.motor(n, reg, max_tier=4)
    found = sorted((r, c) for r in range(n) for c in range(n) if res["grid"][r][c] == gen.STAR)
    if not res["solved"] or found != sorted(cats):
        errors.append("no se llega a la solución por deducción")
    if not fits(gen.medir(n, reg, sol), n):
        errors.append("fuera de la banda de su tamaño")
    return number, errors


def main():
    with open(os.path.join(ROOT, "public", "daily.json")) as f:
        pack = json.load(f)
    with open(os.path.join(ROOT, "public", "levels.json")) as f:
        levels = json.load(f)["levels"]
    boards = pack["boards"]
    failures = []
    if datetime.date.fromisoformat(pack["start"]).weekday() != 0:
        failures.append("el primer día no es lunes")
    if [b[0] for b in boards] != WEEK * WEEKS:
        failures.append("los tamaños no siguen el orden de la semana")
    seen = [b[1] for b in boards] + ["".join(str(g) for row in lv["regions"] for g in row) for lv in levels]
    if len(set(seen)) != len(seen):
        failures.append("hay tableros repetidos")
    with ProcessPoolExecutor(max_workers=4) as pool:
        for number, errors in pool.map(check, enumerate(boards, 1), chunksize=8):
            failures += [f"reto {number}: {e}" for e in errors]
    if failures:
        print("\n".join(failures))
        return 1
    print(f"ok: {len(boards)} retos desde {pack['start']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
