"""Generate independent exploration maps with the installed world builder.

Keep geometry, lift and route coordinates in the same units as Room. Do not
load a campaign, register a visit or touch the combat scene's random stream.
"""
import json
import random
from types import SimpleNamespace

from deepcells import approved_enemy_roster, bestiary, encounters, exploration, levels, longquest, maze, terrain_detail
from deepcells.game import CLS, Game, MINI_TYPES
from deepcells.settings import TILE
from deepcells.weapons import SKILLS, WEAPONS
from world_sites import sites


SEEDS = (31749, 31750, 31751)


def _spawn(room, x, y, extra):
    """Use the installed compatibility table, including retired map tags."""
    cls = CLS[extra["cls"]]
    assert cls.__name__ in approved_enemy_roster.NORMAL
    enemy = cls(x, y, None, size=extra["size"], elite=extra["elite"], lvl=extra["lvl"])
    # The Phaser arena attaches spiders to the local ceiling. Export the
    # grounded spawn for that check. Flyers already have a native offset.
    if not Game.fit_enemy_spawn(SimpleNamespace(room=room), enemy, x, y):
        return None
    return dict(id=cls.__name__, x=enemy.cx, y=enemy.y + enemy.h, size=enemy.size,
                elite=enemy.elite, level=enemy.lvl)


def _trap(room, x, y, extra, mounts):
    # game.spawn_all only keeps a dart launcher if an exposed wall exists.
    kind = extra["kind"]
    if kind == "dart":
        mount = encounters.wall_mount(room, x, y, mounts)
        if mount:
            mounts.add(mount)
            return dict(kind="trap", id="dart", x=mount[0], y=mount[1], dir=mount[2], phase=0)
        kind = "fire"
    return dict(kind="trap", id=kind, x=x, y=y, dir=extra["dir"], phase=extra["phase"])


def _chest(x, y, extra):
    key = extra.get("id", extra["kind"])
    name = "Cofre"
    if key in WEAPONS:
        name = WEAPONS[key]["name"]
    elif key in SKILLS:
        name = SKILLS[key]["name"]
    elif extra["kind"] == "cells":
        name = f'{extra["n"]} cel·les'
    return dict(kind="chest", x=x, y=y, id=key, name=name, reward=extra)


def _region(seed, n):
    room = levels.build_level(n, seed, variation=1)
    objects, enemies, mounts = [], [], set()
    for idx, (ch, x, y, extra) in enumerate(room.spawns):
        if ch == "E":
            actor = _spawn(room, x, y, extra)
            if actor:
                actor["key"] = idx
                enemies.append(actor)
        elif ch == "B":
            objects.append(dict(kind="bench", x=x, y=y))
        elif ch == "H":
            objects.append(dict(kind="heart", x=x, y=y))
        elif ch == "W":
            objects.append(_chest(x, y, extra))
        elif ch == "T":
            objects.append(_trap(room, x, y, extra, mounts))
        elif ch in "MKQ":
            arena = room.arenas[extra["arena"]]
            kind = MINI_TYPES[extra["kind"]].__name__ if ch == "M" else (
                "DragonBoss" if ch == "K" else "KingBoss")
            assert kind in approved_enemy_roster.BOSSES
            objects.append(dict(kind="boss", x=x, y=y, left=arena["x0"], right=arena["x1"],
                                id=kind, name=bestiary.INDEX[kind][1]))
        else:
            raise ValueError(f"Unknown spawn tag {ch}")
    for arena in room.arenas:
        if arena["kind"] != "ambush":
            continue
        wave = []
        for slot in arena["wave"]:
            actor = _spawn(room, slot["tx"] * TILE + TILE // 2, (slot["ty"] + 1) * TILE, slot)
            if actor:
                wave.append(actor)
        objects.append(dict(kind="ambush", x=(arena["x0"] + arena["x1"]) // 2, y=arena["floor_px"],
                            left=arena["x0"], right=arena["x1"], wave=wave))
    title, symbols, rule, answer, clue, story, *_ = exploration.MYSTERIES[n]
    for obj in exploration.placements(room):
        key = obj["kind"]
        name = title
        if key == "stone":
            key += str(obj["number"])
            name = symbols[obj["number"]]
        elif key == "return":
            name = "Entrada secreta"
        objects.append(dict(kind="lore", x=obj["x"], y=obj["y"], id=key, name=name))
    if room.mystery_vault:
        altar = room.mystery_vault["altar"]
        objects.append(dict(kind="lore", x=altar["x"], y=altar["y"], id="vault", name="Cambra interior"))
    objects.append(dict(kind="portal", x=room.portal[0], y=room.portal[1]))
    decor = [[name, x, y, where, room.theme_at(int(x // TILE), int((y - (where == "floor")) // TILE))]
             for name, x, y, where, _ in room.decor]
    decor.extend(terrain_detail.flora(room))
    lifts = [{key: value for key, value in lift.items() if key in ("x", "high", "low", "stops", "ladder")}
             for lift in room.lifts]
    data = dict(id=n, seed=seed, name=longquest.BIOMES[n], theme=maze.THEMES[n],
                w=room.w, h=room.h, grid=["".join(row) for row in room.grid],
                start=room.start, portal=room.portal, next=levels.NEXT.get(n, []), lifts=lifts,
                secrets=[dict(mouth=s["mouth"], bounds=list(s["bounds"])) for s in room.secrets],
                points=room.route_points, edges=room.route_edges, main=room.main_route,
                objects=objects, enemies=enemies, decor=decor, torches=room.torches,
                mystery=dict(title=title, symbols=symbols, rule=rule, answer=answer, clue=clue, story=story))
    data["sites"] = sites(room, n, seed, objects)
    if room.mystery_vault:
        data["mystery"]["spawn"] = room.mystery_vault["spawn"]
    for left, right, _, _, theme in room.theme_boxes:
        if theme == "exterior":
            # theme_at uses a half-open interval of tile columns.
            data["exterior"] = (left, right)
    return data


def export_worlds(g, out):
    """Keep content per biome and seed so that the browser can load one map."""
    assert TILE == 32
    folder = out / "world"
    folder.mkdir(exist_ok=True, parents=True)
    state = random.getstate()
    try:
        for seed in SEEDS:
            for n in range(len(levels.LEVELS)):
                random.seed(seed)
                data = _region(seed, n)
                path = folder / f"{seed}-{n}.json"
                path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    finally:
        random.setstate(state)
    print("Native world layouts", len(SEEDS) * len(levels.LEVELS))
