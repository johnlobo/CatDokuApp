#!/usr/bin/env python3
"""Comprueba public/levels.json: cada nivel tiene una única solución, se resuelve
por deducción (T1..T4, sin adivinar) y su solución cumple las reglas. También los
mundos: 20 niveles en cada uno, sin repetir, y los tamaños de gen_levels.py.

    python3 generator/check_levels.py
"""

import importlib.util
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LEVELS = os.path.join(ROOT, "public", "levels.json")
sys.path.insert(0, HERE)
from gen_levels import LIMITS, MIX, WORLD, fits, load_generator  # noqa: E402


def rules_ok(level):
    n, reg, sol = level["n"], level["regions"], level["solution"]
    if len(sol) != n:
        return "no hay n gatos"
    rows = {r for r, _ in sol}
    cols = {c for _, c in sol}
    regions = {reg[r][c] for r, c in sol}
    if len(rows) != n or len(cols) != n or len(regions) != n:
        return "la solución repite fila, columna o región"
    for a in range(n):
        for b in range(a + 1, n):
            if abs(sol[a][0] - sol[b][0]) <= 1 and abs(sol[a][1] - sol[b][1]) <= 1:
                return "dos gatos se tocan"
    if sorted({g for row in reg for g in row}) != list(range(n)):
        return "las regiones no son 0..n-1"
    return None


def check(level):
    """Errores de un nivel (lista vacía si está bien)."""
    gen = load_generator()
    n, reg = level["n"], level["regions"]
    errors = []
    problem = rules_ok(level)
    if problem:
        errors.append(problem)
    if gen.contar_soluciones(n, reg, limite=2) != 1:
        errors.append("no tiene solución única")
    res = gen.motor(n, reg, max_tier=4)
    if not res["solved"]:
        errors.append("no se resuelve por deducción")
    else:
        found = sorted((r, c) for r in range(n) for c in range(n) if res["grid"][r][c] == gen.STAR)
        if found != sorted(map(tuple, level["solution"])):
            errors.append("la deducción llega a otra solución")
    sol = [0] * n
    for r, c in level["solution"]:
        sol[c] = r
    m = gen.medir(n, reg, sol)
    if (m.t4, m.tier_min) != (level["t4"], level["technique"]):
        errors.append(f"métricas distintas: T4 {m.t4} técnica {m.tier_min}")
    if not fits(m, n):
        errors.append("fuera de la banda de su tamaño")
    return level["level"], errors


def main():
    with open(LEVELS) as f:
        pack = json.load(f)
    levels = pack["levels"]
    failures = []

    if [lv["level"] for lv in levels] != list(range(1, len(levels) + 1)):
        failures.append("los tableros no van numerados 1..N")
    placed = [i for w in pack["worlds"] for i in w["levels"]]
    if sorted(placed + pack["classics"]) != list(range(1, len(levels) + 1)):
        failures.append("hay tableros repetidos en los mundos o sin sitio")
    if [w["name"] for w in pack["worlds"]] != [name for name, _ in MIX]:
        failures.append("los mundos no son los de gen_levels.py")
    for world, (name, mix) in zip(pack["worlds"], MIX):
        sizes = [levels[i - 1]["n"] for i in world["levels"]]
        if len(sizes) != WORLD or tuple(sizes.count(n) for n in sorted(LIMITS)) != mix:
            failures.append(f"{name}: tamaños distintos de los previstos")
        if sizes[-1] != max(sizes):
            failures.append(f"{name}: el jefe no es de los más grandes")
    if any(not 0 < lv["gold"] < LIMITS[lv["n"]] for lv in levels):
        failures.append("hay tiempos de oro sin sentido")
    if len({lv["source"] for lv in levels}) != len(levels):
        failures.append("hay tableros repetidos")

    with ProcessPoolExecutor() as pool:
        for number, errors in pool.map(check, levels):
            failures += [f"nivel {number}: {e}" for e in errors]

    if failures:
        print("\n".join(failures))
        return 1
    print(f"ok: {len(levels)} tableros en {len(pack['worlds'])} mundos y {len(pack['classics'])} clásicos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
