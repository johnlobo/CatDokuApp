#!/usr/bin/env python3
"""Comprueba public/levels.json: cada nivel tiene una única solución, se resuelve
por deducción (T1..T4, sin adivinar), su solución cumple las reglas y la
dificultad sube en orden dentro de cada tramo.

    python3 generator/check_levels.py            # exige los 200 niveles
    python3 generator/check_levels.py --partial  # acepta un borrador (gen_levels.py --draft)
"""

import argparse
import importlib.util
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LEVELS = os.path.join(ROOT, "public", "levels.json")
sys.path.insert(0, HERE)
from gen_levels import TIERS, fits, load_generator  # noqa: E402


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
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--partial", action="store_true")
    args = parser.parse_args()
    with open(LEVELS) as f:
        pack = json.load(f)
    levels = pack["levels"]
    failures = []

    expected = [(t[0], t[2], t[3]) for t in TIERS]
    present = [(t["tier"], t["n"], t["count"]) for t in pack["tiers"]]
    if not args.partial and present != expected:
        failures.append(f"tramos {present}, se esperaban {expected}")
    if [lv["level"] for lv in levels] != list(range(1, len(levels) + 1)):
        failures.append("los niveles no van numerados 1..N")
    if not args.partial and len(levels) != 200:
        failures.append(f"{len(levels)} niveles, se esperaban 200")

    previous_max = None
    for tier in pack["tiers"]:
        group = levels[tier["firstLevel"] - 1: tier["firstLevel"] - 1 + tier["count"]]
        if any(lv["tier"] != tier["tier"] or lv["n"] != tier["n"] for lv in group):
            failures.append(f"tramo {tier['tier']}: niveles de otro tramo o tamaño")
        keys = [(lv["t4"], lv["technique"], lv["steps"]) for lv in group]
        if keys != sorted(keys):
            failures.append(f"tramo {tier['tier']}: la dificultad no sube en orden")
        if previous_max is not None and tier["n"] == previous_max[0] and keys[0][0] < previous_max[1]:
            failures.append(f"tramo {tier['tier']}: empieza más fácil que el tramo anterior")
        previous_max = (tier["n"], keys[-1][0])
    if len({lv["source"] for lv in levels}) != len(levels):
        failures.append("hay tableros repetidos")

    with ProcessPoolExecutor() as pool:
        for number, errors in pool.map(check, levels):
            failures += [f"nivel {number}: {e}" for e in errors]

    if failures:
        print("\n".join(failures))
        return 1
    print(f"ok: {len(levels)} niveles en {len(pack['tiers'])} tramos")
    return 0


if __name__ == "__main__":
    sys.exit(main())
