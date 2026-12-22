"""Measure the patched engine's clean-class combat for Phaser's F3 tests.

A stationary, high-HP native archer receives real melee and lightning hits.
Only the player's clock advances. Projectile observations are at launch,
before physics, target AI, random loot or progression can affect the outcome.
"""
import json
from unittest.mock import patch

import pygame
from arena_reference import configure
from deepcells.classes import CLASSES
from deepcells.entities import Archer, Player
from deepcells.weapons import WEAPONS


DT = 1 / 60


def step(game, *actions):
    held = set(actions)
    game.inp.pressed_set = held - game._bench_held
    game._bench_held = held
    game.real_t += DT
    game.player.update(DT, game.inp, game)


def reset(game, start, spec, face=1):
    p = game.player = Player()
    p.apply_class(spec)
    p.x, p.y = start
    p.facing = face
    p.on_ground = True
    target = Archer(p.cx + face * 48, p.y + p.h, (0, 9001), lvl=0)
    target.hp = target.max_hp = 1000
    target.face = face  # Exercise rear-hit bonuses even on non-dagger weapons.
    game.enemies = [target]
    game.projs, game.traps, game.bolts = [], [], []
    game.fx, game.impacts, game.texts = [], [], []
    game._bench_held = set()
    return p, target


def launch(s, cam):
    return dict(x=s.x-cam[0], y=s.y-cam[1], vx=s.vx, vy=s.vy, w=s.w, h=s.h,
                life=s.life, dmg=s.dmg, kb=s.kb, pierce=s.pierce, kind=s.kind,
                explode=s.explode)


def attack(game, start, spec, wid, combo, face):
    p, target = reset(game, start, spec, face)
    p.weapons = [wid, "espasa" if wid != "espasa" else "llanca"]
    if combo:
        p.combo, p.combo_t, p.last_slot = combo - 1, 1., 0
    boxes, cues, shots, guards = [], [], [], []
    native_hit = game.hit_targets

    def observe(box, *args, **kw):
        x, y, w, h = box
        boxes.append([tick, x-game.cam[0], y-game.cam[1], w, h])
        return native_hit(box, *args, **kw)

    game.sfx.play = lambda cue: cues.append([tick, cue])
    with patch.object(game, "hit_targets", observe):
        for tick in range(1, 241):
            before = len(game.projs)
            if tick == 1:
                step(game, "attack")
                assert p.atk and p.atk["combo"] == combo, (spec["id"], wid, combo)
            else:
                step(game)
            shots.extend([tick, launch(s, game.cam)] for s in game.projs[before:])
            if p.invuln > 0:
                guards.append(tick)
            if p.atk is None:
                break
        else:
            raise AssertionError(("Attack never ended", spec["id"], wid, combo))
    assert shots or target.hp < target.max_hp, (spec["id"], wid, combo)
    return dict(classId=spec["id"], wid=wid, combo=combo, face=face,
                ticks=tick, boxes=boxes, cues=cues, guards=guards, shots=shots,
                damage=target.max_hp-target.hp, ammo=p.ammo_of(wid), x=p.x-game.cam[0])


def skill(game, start, spec, slot):
    p, target = reset(game, start, spec)
    p.hp = p.max_hp / 2
    cues = []
    game.sfx.play = cues.append
    key = ("spell", "skill")[slot]
    step(game, key)
    step(game)
    step(game, key)  # A second tap during cooldown must not activate it again.
    return dict(classId=spec["id"], slot=slot, id=p.skills[slot], cues=cues,
                cooldowns=p.scd, hp=p.hp, shield=p.shield, shieldT=p.shield_t,
                blind=target.blind, slow=target.slow,
                bombs=[dict(dmg=s.dmg, skill=s.skill, vx=s.vx, vy=s.vy,
                            x=s.x-game.cam[0], y=s.y-game.cam[1]) for s in game.projs],
                traps=[dict(dmg=t.dmg, x=t.x-game.cam[0], y=t.y-game.cam[1],
                            uses=t.uses, life=t.life) for t in game.traps])


def export_combat_traces(audit_dir):
    display = pygame.display.set_mode
    with patch.object(pygame.display, "set_mode", lambda size, *args, **kw: display(size, 0)):
        game, _ = configure()
    start = game.player.x, game.player.y
    attacks = [attack(game, start, spec, wid, combo, face)
               for spec in CLASSES for wid, weapon in WEAPONS.items()
               for combo in range(weapon["combo"]) for face in (-1, 1)]
    skills = [skill(game, start, spec, slot) for spec in CLASSES for slot in (0, 1)]
    (audit_dir / "combat-traces.json").write_text(
        json.dumps(dict(attacks=attacks, skills=skills), separators=(",", ":"), allow_nan=False)
    )
    print("Native F3:", len(attacks), "weapon timelines,", len(skills), "class skill trials")
