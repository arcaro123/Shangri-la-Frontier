"""Probe equipped weapons through the patched game's real attack functions.

Targets stand still so the same contact order can be reproduced without
advancing the AI or campaign. The game state lives only in this test session.
"""
import json
from unittest.mock import patch

import pygame
from arena_reference import configure
from combat_traces import DT, reset
from deepcells import progression, weapon_mastery
from deepcells import vortex_attunements as tuning, vortex_gear as gear
from deepcells import vortex_guild as guild, vortex_refuge as refuge
from deepcells.classes import CLASS_BY_ID
from deepcells.entities import Archer
from deepcells.weapons import WEAPONS


def scenarios():
    # Keep baseline, permanent upgrades and temporary bonuses separate.
    for wid, weapon in WEAPONS.items():
        for combo in range(weapon["combo"]):
            yield "base", wid, combo, {}
            yield "engraved", wid, combo, dict(upgraded=True, hp=.35, ground=False)
            yield "legendary", wid, combo, dict(
                upgraded=True, quality=4, mods=["power", "swift"], roll=.55,
                hp=.35 if weapon["kind"] == "melee" else 1., slot=1,
                disciplines=["valor", "arcana", "ritme", "guarda", "flux", "ritme"],
                mutations=["duel", "focus", "concord"],
            )
    # Exercise every compatible affix and both sides of each condition.
    for key, spec in gear.AFFIXES.items():
        wid = next(w for w in WEAPONS if gear.compatible(w, key))
        condition = spec[6]
        for active in ([True] if condition == "always" else [True, False]):
            last = (condition == "last" and active) or (condition == "first" and not active)
            ground = condition not in ("ground", "air") or (condition == "ground") == active
            low = (condition == "low" and active) or (condition == "full" and not active)
            yield f"affix-{key}-{active}", wid, WEAPONS[wid]["combo"]-1 if last else 0, dict(
                quality=1, mods=[key], hp=.35 if low else 1., ground=ground,
                roll=0 if condition == "after_roll" and not active else .55)
    for cid, paths in guild.CLASS_PATHS.items():
        for index, (_, effect, _) in enumerate(paths):
            wid = "arc" if effect in ("air", "ranged") else "bacul_gel" if effect == "magic" else "espasa"
            yield f"guild-{cid}-{index}", wid, WEAPONS[wid]["combo"]-1, dict(
                cid=cid, guild_path=index, hp=.35, roll=.55, ground=effect != "air",
                mutations=["balance", "wind", "anchor"])


def measure(game, start, scenario, wid, combo, *, cid="espadatxi", slot=0, hp=1.,
            ground=True, roll=0., upgraded=False, quality=0, mods=(), disciplines=(),
            mutations=(), guild_path=None):
    p, _ = reset(game, start, CLASS_BY_ID[cid])
    p.weapons = [wid, "arc" if WEAPONS[wid]["kind"] == "melee" else "espasa"]
    if slot:
        p.weapons.reverse()
    p.hp *= hp
    p.roll_cd, p.on_ground = roll, ground
    p.scd = [5., 8.]
    previous = 1-slot if scenario != "base" else None
    p._vortex_last_slot = p._vortex_mutation_slot = p._guild_slot = previous
    if combo:
        p.combo, p.combo_t, p.last_slot = combo-1, 1., slot
    game.meta["weapon_branches"] = {wid: ["power", "tempo", "power"]} if upgraded else {}
    game.meta["mastery"] = {wid: weapon_mastery.XP if upgraded else weapon_mastery.XP-1}
    game.meta["engravings"] = ({
        wid: [node.effect for node in progression.nodes(wid)], "paths": ["poise"]
    } if upgraded else {})
    game.meta["relics"] = {"equipped": ["heart", "clock"] if upgraded else []}
    game.expedition_state = {
        tuning.KEY: {str(i): key for i, key in enumerate(disciplines)},
        refuge.KEY: {"mutations": list(mutations)},
        gear.KEY: {"slots": [None, None]},
    }
    game.expedition_state[gear.KEY]["slots"][slot] = dict(id=wid, q=quality, mods=list(mods), legend=wid)
    inputs = dict(branches=game.meta["weapon_branches"], mastery=game.meta["mastery"],
                  engravings=game.meta["engravings"], ranks=tuning.ranks(game),
                  mutations=refuge.selected(game), relics=game.meta["relics"]["equipped"],
                  gear=gear.inherit(game)["slots"])
    if guild_path is not None:
        game.expedition_state[guild.KEY] = {"class": cid, "path": guild_path, "completed": 4}
        inputs["guild"] = dict(effect=guild.profile(game)[1], rank=guild.rank(game))
    p.start_attack(slot, game.inp, game)
    attack = p.atk
    assert attack and attack["combo"] == combo
    w = attack["w"]
    fields = ("dmg", "kb", "startup", "active", "recovery", "reach", "tags", "arts", "color",
              "lunge", "speed", "range", "chain", "signature")
    expected = {key: w.get(key) for key in fields}
    expected["legend"] = w.get("vortex_legend")
    # Three unique targets let group effects fire on the same active substep.
    # Their high maximum HP ensures execute can trigger without causing a kill.
    game.enemies = []
    distance = {"llanca": 103, "fuet": 105, "arc": 240, "arc_llarg": 240}.get(wid, 40)
    for i in range(3):
        e = Archer(p.cx+distance, p.y+p.h, (0, 9000+i), lvl=0)
        e.max_hp, e.hp, e.armor, e.face = 5000, 1000, wid == "maca", -1
        game.enemies.append(e)
    target = game.enemies[0]
    row = dict(scenario=scenario, classId=cid, wid=wid, slot=slot, kit=p.weapons,
               combo=combo, hp=p.hp, ground=ground, roll=roll, previous=previous,
               modifiers=inputs, weapon=expected, activeMods=attack.get("vortex_mods", []),
               target=dict(x=target.x-game.cam[0], y=target.y-game.cam[1],
                           w=target.w, h=target.h, armor=target.armor))
    for tick in range(1, 241):
        p.update_attack(DT, game)
        if p.atk is None:
            break
    else:
        raise AssertionError((scenario, wid, combo, "attack never ended"))
    launches = [dict(kind=s.kind, life=s.life, dmg=s.dmg, vx=s.vx, pierce=s.pierce,
                     explode=s.explode) for s in game.projs]
    for _ in range(24):
        for shot in game.projs:
            if not shot.dead:
                shot.update(DT, game)
    assert any(e.hp < 1000 for e in game.enemies), (scenario, wid, combo)
    row["outcome"] = dict(ticks=tick, launches=launches, hp=p.hp, shield=p.shield,
                          shieldT=p.shield_t, roll=p.roll_cd, vy=p.vy, skills=p.scd,
                          ammo=p.ammo_of(wid), recovery=w["recovery"],
                          targets=[dict(damage=1000-e.hp, slow=e.slow, poison=e.poison,
                                        stun=e.stun, vx=e.vx) for e in game.enemies])
    return row


def export_modifier_traces(audit_dir):
    display = pygame.display.set_mode
    with patch.object(pygame.display, "set_mode", lambda size, *args, **kw: display(size, 0)):
        game, _ = configure()
    start = game.player.x, game.player.y
    rows = [measure(game, start, label, wid, combo, **opts)
            for label, wid, combo, opts in scenarios()]
    (audit_dir / "modifier-traces.json").write_text(
        json.dumps(rows, separators=(",", ":"), allow_nan=False))
    print("Native F3:", len(rows), "equipment, mastery and modifier trials")
