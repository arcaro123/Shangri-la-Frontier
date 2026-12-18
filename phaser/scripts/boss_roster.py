"""Export the eight installed guardians independently of the benchmark fight."""
import json
import random
from contextlib import contextmanager
from copy import copy
from types import SimpleNamespace
from unittest.mock import patch

from deepcells import approved_enemy_roster, bestiary, bosses, minibosses
from deepcells import full_enemy_animation as full
from deepcells.rooms import Room
from deepcells.settings import TILE


SHEETS = {**full.BOSS_SHEETS, "DragonBoss": "dragon", "KingBoss": "king"}
WIDTH = 20 * TILE
FLOOR = 9 * TILE


@contextmanager
def _seeded(seed):
    previous = random.getstate()
    try:
        random.seed(seed)
        yield
    finally:
        random.setstate(previous)


def _guardians(left, floor):
    assert SHEETS.keys() == approved_enemy_roster.BOSSES
    for kind in SHEETS:
        module = minibosses if kind in full.BOSS_SHEETS else bosses
        b = getattr(module, kind)(left + 13.5 * TILE, floor, kind)
        b.arena = (left, left + WIDTH)
        b.awake = True
        b.face = -1
        b.on_ground = not b.flying
        if kind == "KingBoss":
            # Start at the native hover height so the 208 px sprite clears the floor.
            b.y = b.floor_y() - 132 - b.h / 2
        b.home = (b.cx, b.cy)
        yield b


def export_bosses(g, actor, cam):
    """Construct in world coordinates before the common camera translation."""
    profiles = {}
    left, top = cam
    floor = g.boss.floor_px
    assert floor - top == FLOOR
    with _seeded(g.seed):
        for b in _guardians(left, floor):
            kind = type(b).__name__
            assert b.boss and b.hp == b.max_hp > 0 and b.dmg > 0, kind
            assert left <= b.x < b.x + b.w <= left + WIDTH, kind
            assert top <= b.y < b.y + b.h <= floor, kind
            data = actor(b, SHEETS[kind], b.h)
            data.update(id=kind, name=bestiary.INDEX[kind][1], state=b.state,
                        arena=[x - left for x in b.arena], idle=b.idle_t,
                        floor=b.floor_px - top)
            if kind in full.MATERIAL:
                data["tint"] = int.from_bytes(bytes(full.MATERIAL[kind]), "big")
            profiles[kind] = data
    return profiles


class _Draws:
    """Record the native script's draws independently of cosmetic randomness."""

    def __init__(self):
        self.values = []

    def uniform(self, lo, hi):
        value = random.uniform(lo, hi)
        self.values.append((value - lo) / (hi - lo))
        return value

    def choice(self, population):
        value = random.choice(population)
        # Replay the same discrete selection via a unit-interval draw.
        self.values.append((population.index(value) + .5) / len(population))
        return value


def _actions(b):
    # Union of the pools in installed boss_identity.pick across all phases.
    # Inherited legacy attacks absent from the installed selectors stay out.
    if isinstance(b, bosses.DragonBoss):
        return ("combo", "leap", "breath", "crystal_rain")
    if isinstance(b, bosses.KingBoss):
        return ("aimed", "dive", "orbs", "spikes", "crown")
    return [action.__name__.removeprefix("a_") for action in b.attacks()]


def _trace(template, player, room, phase, action):
    """Run one installed script to completion, sampling after physics at each yield."""
    b = copy(template)
    b.hp = b.max_hp * (1., .5, .2)[phase - 1]
    assert b.phase() == phase
    b._visual_phase = phase  # isolate the action from the phase-change interruption
    kind = type(b).__name__
    cues, summons, rows = [], [], []

    def spawn(cls, x, bottom, key=None, size="mitja", **kwargs):
        summons.append(dict(kind=cls.__name__, x=x, bottom=bottom, size=size))
        return SimpleNamespace()

    sim = SimpleNamespace(room=room, player=player, enemies=[b], projs=[], hazards=[],
                          level_no=0, spawn_enemy=spawn, sfx=SimpleNamespace(play=cues.append),
                          burst=lambda *_: None, add_shake=lambda *_: None)
    b.g = sim
    b.start(getattr(b, "a_" + action)())
    script = b.script

    def observed():
        nonlocal yielded
        for value in script:
            yielded = True
            yield value

    b.script = observed()
    draws = _Draws()
    with patch.object(bosses, "random", draws), patch.object(minibosses, "random", draws):
        for tick in range(1, 601):
            yielded = False
            b.update(1 / 60, sim)
            if not yielded and b.script is not None:
                continue
            shots = [dict(x=s.x, y=s.y, vx=s.vx, vy=s.vy, w=s.w, h=s.h, dmg=s.dmg,
                          grav=s.grav, life=s.life, kind=s.kind, color=s.color) for s in sim.projs]
            hazards = [dict(box=h.box(), life=h.life, dmg=h.dmg, delay=h.delay, color=h.color)
                       for h in sim.hazards]
            rows.append(dict(tick=tick, wait=b.wait, condition=b.cond is not None,
                             script=b.script is not None, tele=b.tele, swing=b.swing,
                             alpha=getattr(b, "alpha", 255), auto=b.auto, state=b.state,
                             face=b.face, ground=b.on_ground, x=b.x, y=b.y, vx=b.vx, vy=b.vy,
                             armor=b.armor, vulnerability=b.vuln_mult, idle=b.idle_t,
                             shots=shots, hazards=hazards, summons=summons[:], cues=cues[:]))
            sim.projs.clear()
            sim.hazards.clear()
            summons.clear()
            cues.clear()
            if b.script is None:
                break
        else:
            raise AssertionError(f"Unfinished native action {kind}.{action}, phase {phase}")
    return dict(kind=kind, action=action, phase=phase, hp=b.hp, random=draws.values, rows=rows)


def export_openings(g, audit_dir):
    """Use a flat duel room, a stationary target and the real Boss.update at 60 Hz."""
    room = Room("guardians", "guardians", WIDTH // TILE, 12)
    for y in range(FLOOR // TILE):
        room.grid[y] = ["."] * room.w
    player = copy(g.player)
    player.x -= g.cam[0]
    player.y -= g.cam[1]
    with _seeded(g.seed):
        templates = list(_guardians(0, FLOOR))
        cases = [_trace(b, player, room, phase, action) for b in templates
                 for action in _actions(b) for phase in (1, 2, 3)]
    path = audit_dir / "boss-openings.json"
    path.write_text(json.dumps(cases, separators=(",", ":"), allow_nan=False))
    print("Native guardian scripts:", len(cases), "cases,", sum(len(c["rows"]) for c in cases), "samples")
