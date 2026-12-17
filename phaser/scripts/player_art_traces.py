"""Observe the installed Player.draw pipeline at 60 Hz, including weapon layers."""
import json
import random
from copy import copy, deepcopy
from unittest.mock import patch

import pygame
from combat_traces import reset, step, DT
from deepcells import sprites as SPR
from deepcells.classes import CLASSES, CLASS_BY_ID
from deepcells.weapons import ART, WEAPONS


def export_player_art(g, audit_dir):
    # The reference arena and RNG stream are reused by other exporters.
    state = random.getstate()
    try:
        game = copy(g)
        game.inp, game.sfx, game.meta = copy(g.inp), copy(g.sfx), deepcopy(g.meta)
        game.expedition_state = deepcopy(g.expedition_state)
        game.inp.held = lambda name: name in game._bench_held
        game.sfx.play = lambda cue: None
        timelines = capture(game)
    finally:
        random.setstate(state)
    (audit_dir / "player-art.json").write_text(json.dumps(
        timelines, separators=(",", ":"), allow_nan=False))
    count = sum(len(t["frames"]) for t in timelines)
    print("Native player art:", len(timelines), "timelines,", count, "rendered poses")


def capture(game):
    start = game.player.x, game.player.y
    canvas = pygame.Surface((640, 360))
    source = {}
    for path in sorted((SPR.ASSETS / "pixel").glob("player_*.png")):
        for i, image in enumerate(SPR.strip("pixel/" + path.name, 128)):
            # An invisible cell would trigger the native fallback renderer.
            assert image.get_bounding_rect(min_alpha=24).width, (path, i)
            source[image] = (path.stem, i)
    original_scale, original_weapon = SPR.scaled, SPR.weapon_blit

    def scaled(image, scale):
        result = original_scale(image, scale)
        if image in source:
            # Afterimages precede the live body in Player.draw.
            observed["body"] = [*source[image], result.get_width()]
        return result

    def weapon(s, wid, x, y, angle, flipv=False, alpha=None, drawn=False, branches=()):
        if alpha is None:
            # Compare the same quantized angle as the original rotation cache.
            p = game.player
            angle = 0 if ART[wid]["fixed"] else round(angle / 6) * 6
            observed["weapon"] = [wid, round(x - (p.cx - game.cam[0]), 6),
                                  round(y - (p.y + p.h + 1 - game.cam[1]), 6),
                                  angle, flipv, drawn]
        return original_weapon(s, wid, x, y, angle, flipv, alpha, drawn, branches)

    def sample():
        observed.clear()
        game.player.draw(canvas, game.cam, game)
        return [*observed["body"], game.player.facing, observed.get("weapon")]

    observed, timelines = {}, []
    with patch.object(SPR, "scaled", scaled), patch.object(SPR, "weapon_blit", weapon):
        for spec in CLASSES:
            for wid, w in WEAPONS.items():
                for combo in range(w["combo"]):
                    for face in (-1, 1):
                        p, _ = reset(game, start, spec, face)
                        p.weapons = [wid, "espasa" if wid != "espasa" else "llanca"]
                        if combo:
                            p.combo, p.combo_t, p.last_slot = combo - 1, 1., 0
                        frames = [sample()]
                        step(game, "attack")
                        assert p.atk and p.atk["combo"] == combo
                        while p.atk:
                            frames.append(sample())
                            assert len(frames) < 241
                            step(game)
                        frames.append(sample())
                        timelines.append(dict(kind="attack", classId=spec["id"],
                                              wid=wid, combo=combo, face=face, frames=frames))
            for slot in (0, 1):
                p, _ = reset(game, start, spec)
                p.hp = p.max_hp / 2
                step(game, ("spell", "skill")[slot])
                frames = [sample()]
                for _ in range(18):
                    step(game)
                    frames.append(sample())
                timelines.append(dict(kind="skill", classId=spec["id"], slot=slot, frames=frames))

        spec = CLASS_BY_ID["espadatxi"]
        for kind, ticks in (("heal", 39), ("hurt", 24), ("death", 60), ("dash", 25),
                            ("idle", 240), ("jump", 55), ("slam", 36), ("social", 60)):
            p, _ = reset(game, start, spec)
            frames = []
            if kind == "heal":
                p.hp = p.max_hp / 2
            if kind in ("hurt", "death"):
                p.hurt(999 if kind == "death" else 1, p.cx - 50, game)
                game.dead_t = 0.
                frames.append(sample())
            for i in range(ticks):
                if kind == "social":
                    game.mode = "dialog"
                    game.real_t = i * DT
                    game.npc_beat = dict(kind="greet", start=0)
                elif kind == "death":
                    game.dead_t += DT
                elif kind == "slam" and i == 10:
                    step(game, "down", "attack")
                elif kind in ("jump", "slam") and i < 10:
                    step(game, "jump")
                elif kind == "heal" or (kind == "dash" and i == 0):
                    step(game, kind)
                else:
                    step(game)
                frames.append(sample())
            timelines.append(dict(kind=kind, classId=spec["id"], frames=frames))
    return timelines
