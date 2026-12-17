"""Record installed Slime and Spider decisions at the native AI boundary."""
from copy import copy
import json
import random

from deepcells.entities import Slime, Spider
from deepcells.rooms import Room
from deepcells.settings import TILE


def export_jumpers(g, audit_dir):
    rng = random.getstate()
    try:
        game = copy(g)
        game.player = copy(g.player)
        game.boss = None
        game._vortex_ai_index = None
        room = game.room = Room("jumpers", "jumpers", 26, 13)
        floor = 10 * TILE
        room.grid = [list("#"*room.w if y >= 10 or y == 1 else "#"+"."*(room.w-2)+"#")
                     for y in range(room.h)]
        grid = ["".join(row) for row in room.grid]
        trials, splits = [], []

        def trial(cls, scenario, x, target, ticks):
            enemy = cls(x, floor, (0, 9910))
            game.enemies = game._enemy_ai_active = [enemy]
            enemy.on_ground = True
            enemy.t, enemy.cool = 0., 0.
            p = game.player
            p.y = floor-p.h
            p.x = target-p.w/2
            if scenario == "ceiling":
                enemy.state, enemy.anchor_y = "hang", 2*TILE-6
                enemy.y, enemy.on_ground, enemy.flying = 2*TILE+12, False, True
            if scenario == "smoke":
                enemy.blind = .35
            frames = []
            native_ai = enemy.ai

            def observe(dt, world):
                e = enemy
                before = dict(x=e.x, y=e.y, vx=e.vx, vy=e.vy, ground=e.on_ground,
                              state=e.state, timer=e.st, time=e.t, face=e.face, flying=e.flying,
                              cool=e.cool, blind=e.blind, hitWall=e.hit_wall,
                              jumpingAttack=getattr(e, "jumping_attack", False),
                              anchorY=getattr(e, "anchor_y", 32))
                native_ai(dt, world)
                remaining = e.st if e.state in ("windup", "recover") else 0
                after = [e.state, remaining, e.face, e.vx, e.vy, e.cool, e.on_ground,
                         e.flying, e.y, getattr(e, "jumping_attack", False), e.touch_dmg()]
                frames.append([before, p.x, p.y, dt, after])

            # Sample only ticks when native pack navigation delegates to this species.
            enemy.ai = observe
            for i in range(ticks):
                if scenario == "out-of-range" and i == 10:
                    p.x = 700-p.w/2
                if scenario == "cross" and i == 12:
                    p.x = x-86-p.w/2
                enemy.update(1/60, game)
            assert frames
            trials.append(dict(kind=cls.__name__, scenario=scenario, frames=frames))

        trial(Slime, "jump", 360, 190, 160)
        trial(Slime, "cross", 320, 420, 100)
        trial(Slime, "out-of-range", 180, 400, 90)
        trial(Spider, "chase", 340, 130, 170)
        trial(Spider, "ceiling", 416, 480, 168)
        trial(Spider, "smoke", 256, 200, 125)

        for size, x, blocked in (("gran", 350, []), ("mitja", 330, []), ("petit", 330, []),
                                 ("gran", 320, [(8, 9, "#")]), ("mitja", 320, [(10, 9, "S")]),
                                 ("gran", 320, [(9, 9, "#"), (10, 9, "S"), (11, 9, "#")])):
            room.grid = [list(row) for row in grid]
            for tx, ty, tile in blocked:
                room.grid[ty][tx] = tile
            enemy = Slime(x, floor, None, size=size)
            game.enemies = []
            enemy.on_death(game)
            children = [[e.x, e.y, e.w, e.h, e.size, e.split, e.vx, e.vy, e.cool,
                         e.hp, e.contact, e.face] for e in game.enemies]
            splits.append(dict(size=size, x=enemy.x, y=enemy.y, blocked=blocked, children=children))
        data = dict(grid=grid, trials=trials, splits=splits)
        (audit_dir / "jumper-traces.json").write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))
        print("Native jumper AI:", sum(len(t['frames']) for t in trials), "decisions,", len(splits), "splits")
    finally:
        random.setstate(rng)
