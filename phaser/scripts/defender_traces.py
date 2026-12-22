"""Record installed knight and mage decisions without global pursuit or physics."""
from copy import copy
from types import SimpleNamespace
from unittest.mock import patch
import json
import random

from deepcells.entities import Knight, Mage
from deepcells.exceptional_enemies import decorate
from deepcells.rooms import Room

DT = 1 / 60


def trial(g, kind, scenario, count, distance, rare=False):
    room = Room("guard", "guard", 22, 12)
    for y in range(1, 9):
        room.grid[y] = list("#" + "." * 20 + "#")
    e = kind(272, 288, (0, 9801))
    e.on_ground = True
    e.face, e.t, e.cool = 1, 0., 0.
    sheet = kind.__name__.lower()
    if rare:
        assert decorate(e, sheet)
    ally = Knight(345, 288, (0, 9802))
    ally.hp = ally.max_hp * .4
    p = copy(g.player)
    p.x, p.y = e.cx + distance - p.w / 2, 288 - p.h
    cues, hits, shots = [], [], []
    p.hurt = lambda dmg, x, *a, **kw: hits.append([dmg, x])
    sim = SimpleNamespace(room=room, player=p, sfx=SimpleNamespace(play=cues.append),
                          projs=shots, burst=lambda *_: None, text=lambda *_: None,
                          enemies=[e, ally], amb_active=None, boss=None, attackers=lambda _: 0)
    spec = dict(x=e.x, y=e.y, w=e.w, h=e.h, dmg=e.dmg, hp=e.hp, face=e.face, sheet=sheet)
    steps = []
    # Pin only teleport choices. The installed AI still chooses a landing
    # position through Room.find_spot and resolves both transition timers.
    with patch.object(random, "choice", return_value=1), patch.object(random, "randint", return_value=220):
        for tick in range(count):
            if scenario == "lost aim" and tick == 16:
                p.y -= 155
            if scenario == "interrupted" and tick == 35:
                e.blind = 1.
            e.t += DT
            e.cool = max(0., e.cool - DT)
            e.ai(DT, sim)
            launch = [[s.x, s.y, s.vx, s.vy, s.dmg, s.life, s.w, s.h, s.hostile, s.kb,
                       list(s.color)] for s in shots]
            steps.append([p.x, p.y, e.blind, e.state, e.face, e.x, e.y, e.vx, e.cool,
                          e.st if e.state != "idle" else 0., getattr(e, "alpha", 255), ally.hp,
                          cues[:], hits[:], launch])
            shots.clear()
            hits.clear()
            cues.clear()
    return dict(name=scenario, spec=spec, rare=rare,
                grid=["".join(row) for row in room.grid], steps=steps)


def export_defenders(g, audit_dir):
    rng = random.getstate()
    try:
        cases = [
            trial(g, Knight, "turn and lunge", 161, -54),
            trial(g, Knight, "bronze rhythm", 320, 52, True),
            trial(g, Mage, "triple shot", 94, -174),
            trial(g, Mage, "lost aim", 55, 163),
            trial(g, Mage, "teleport", 75, -65),
            trial(g, Mage, "ally channel", 179, 150, True),
            trial(g, Mage, "interrupted", 72, 150, True),
        ]
    finally:
        random.setstate(rng)
    path = audit_dir / "defender-traces.json"
    path.write_text(json.dumps(cases, separators=(",", ":"), allow_nan=False))
    print("Native defender AI:", len(cases), "scenarios,", sum(len(c["steps"]) for c in cases), "ticks")
