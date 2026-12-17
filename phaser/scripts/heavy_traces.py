"""Run native heavy AI and body movement in isolated, deterministic rooms.

Call the species AI directly to separate attack decisions from group pursuit,
steering and stun processing. Record damage requests before player defences.
"""
from copy import copy
from types import SimpleNamespace
import json
import random

from deepcells.entities import Golem, Ogre, Minotaur
from deepcells.rooms import Room
from deepcells.settings import GRAVITY, MAX_FALL, TILE

DT = 1 / 60


def trial(game, kind, distance, ticks, terrain="flat", blocked=0, retreat=None):
    room = Room("heavy", "heavy", 44, 16)
    for y in range(1, 13):
        room.grid[y] = list("#" + "." * 42 + "#")
    if terrain == "wall":
        for y in range(1, 13):
            room.grid[y][25] = "#"
    if terrain == "edge":
        for y in range(13, 16):
            room.grid[y][25:30] = ["."] * 5
    e = kind(16*TILE, 13*TILE, (0, 0), size="mitja", lvl=0)
    e.on_ground = True
    p = copy(game.player)
    p.x, p.y = e.cx + distance - p.w/2, 13*TILE - p.h
    cues, hits, shots = [], [], []
    p.hurt = lambda dmg, x, *a, **kw: hits.append([dmg, x])
    sim = SimpleNamespace(room=room, player=p, sfx=SimpleNamespace(play=cues.append),
                          projs=shots, add_shake=lambda *_: None, burst=lambda *_: None,
                          attackers=lambda _: 2 if tick < blocked else 0)
    spec = dict(x=e.x, y=e.y, w=e.w, h=e.h, dmg=e.dmg, hp=e.hp, face=e.face,
                sheet=kind.__name__.lower(), stepUp=e.step_up)
    steps = []
    for tick in range(ticks):
        if tick == retreat:
            p.x += 320
        e.cool = max(0., e.cool - DT)
        e.ai(DT, sim)
        e.vy = min(MAX_FALL, e.vy + GRAVITY*DT)
        e.move(DT, room)
        launch = [[s.kind, s.x, s.y, s.vx, s.vy, s.dmg, s.life, s.w, s.h, s.hostile, s.kb,
                   list(s.color)] for s in shots]
        steps.append([p.x, e.state, e.face, e.x, e.y, e.vx, e.vy, e.on_ground,
                      e.cool, e.st if e.state != "idle" else 0., e.armor, e.vuln_mult,
                      e.touch_dmg(), cues[:], hits[:], launch])
        shots.clear()
        hits.clear()
        cues.clear()
    return dict(name=f"{kind.__name__} {terrain} {distance} {ticks}", spec=spec,
                blocked=blocked, grid=["".join(row) for row in room.grid], py=p.y, steps=steps)


def export_heavy(g, audit_dir):
    rng = random.getstate()
    try:
        cases = [
            trial(g, Golem, -155, 233, blocked=65),
            trial(g, Golem, 50, 180),
            trial(g, Ogre, -52, 126, blocked=12),
            trial(g, Ogre, 196, 243),
            trial(g, Ogre, 212, 116, retreat=26),
            trial(g, Minotaur, 160, 190, terrain="wall"),
            trial(g, Minotaur, 160, 160, terrain="edge"),
            trial(g, Minotaur, 260, 160),
        ]
    finally:
        random.setstate(rng)
    path = audit_dir / "heavy-traces.json"
    path.write_text(json.dumps(cases, separators=(",", ":"), allow_nan=False))
    print("Native heavy AI:", len(cases), "scenarios,", sum(len(c["steps"]) for c in cases), "ticks")
