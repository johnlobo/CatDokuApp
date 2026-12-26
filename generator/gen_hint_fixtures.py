#!/usr/bin/env python3
"""Casos de prueba de las pistas: lo que responde hint_model.py en tests/fixtures/hints.json.

src/core/hint.test.ts comprueba que src/core/hint.ts da exactamente lo mismo.
Como en las pruebas del juego de CPC: estados aleatorios de cada tramo (con
alguna X mal puesta) y las pistas que salen al resolver niveles enteros con
las propias pistas del modelo (llegan a FIT y TRIAL).

    python3 generator/gen_hint_fixtures.py
"""

import json
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import hint_model  # noqa: E402

LEVELS = os.path.join(ROOT, "public", "levels.json")
# El primer y el último tablero de cada tramo de los 200 originales, de 5x5 a 11x11.
SPANS = [(1, 10), (11, 20), (21, 30), (31, 40), (41, 50), (51, 70), (71, 110), (111, 200)]
OUTPUT = os.path.join(ROOT, "tests", "fixtures", "hints.json")


def case(n, grid, cats, marks, found):
    kind, target, blink, extra = found
    out = dict(marks=list(marks), kind=kind, target=target, blink=sorted(blink))
    if kind == hint_model.ONE:
        out["family"] = extra
    if kind == hint_model.FIT:
        out["fit"] = dict(k=extra[0], a=extra[1], b=extra[2])
    return out


def main():
    with open(LEVELS) as f:
        pack = json.load(f)
    rng = random.Random(7)
    boards = []
    seen = set()
    for low, high in SPANS:
        picks = [low - 1, high - 1]
        solve = low in (41, 51, 111)
        for index in picks:
            level = pack["levels"][index]
            n = level["n"]
            grid = [g for row in level["regions"] for g in row]
            cats = [tuple(c) for c in level["solution"]]
            solution = {r * n + c for r, c in cats}
            cases = []
            for _ in range(12):
                marks = [1 if i in solution and rng.random() < 0.3 else 0 for i in range(n * n)]
                cand = hint_model.compute(n, grid, [0] * (n * n), [m == 1 for m in marks])[0]
                for i in range(n * n):
                    if marks[i] == 0 and (not cand[i] and rng.random() < 0.95
                                          or i not in solution and rng.random() < 0.15):
                        marks[i] = 2
                if rng.random() < 0.2:
                    marks[rng.choice(sorted(solution))] = 2      # una X mal puesta
                if all(marks[i] == 1 for i in solution):
                    continue
                found = hint_model.hint(n, grid, cats, marks)
                seen.add(found[0])
                cases.append(case(n, grid, cats, marks, found))
            solved = []
            if solve and index == picks[-1]:
                marks = [0] * (n * n)
                while True:
                    found = hint_model.hint(n, grid, cats, marks)
                    seen.add(found[0])
                    solved.append(case(n, grid, cats, marks, found))
                    if found[0] == hint_model.NONE:
                        break
                    hint_model.apply(n, grid, marks, found)
            boards.append(dict(level=level["level"], cases=cases, solve=solved))
    expected = {hint_model.RULED, hint_model.ONE, hint_model.FIT, hint_model.TRIAL, hint_model.NONE}
    if seen != expected:
        sys.exit(f"faltan tipos de pista: {sorted(expected - seen)}")
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    with open(OUTPUT, "w") as f:
        json.dump(dict(boards=boards), f, separators=(",", ":"))
        f.write("\n")
    total = sum(len(b["cases"]) + len(b["solve"]) for b in boards)
    print(f"{total} casos en {os.path.relpath(OUTPUT, ROOT)}")


if __name__ == "__main__":
    main()
