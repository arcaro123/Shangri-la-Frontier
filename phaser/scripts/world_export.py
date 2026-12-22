"""Generate independent exploration maps with the installed world builder.

Keep geometry, lift and route coordinates in the same units as Room. Do not
load a campaign, register a visit or touch the combat scene's random stream.
"""
import json
import random
from types import SimpleNamespace

from deepcells import approved_enemy_roster, bestiary, encounters, exploration, levels, longquest, maze, terrain_detail
from deepcells import exceptional_enemies, expedition_features, rare_landmarks, vortex_attunements, vortex_routes
from deepcells.game import CLS, Game, MINI_TYPES
from deepcells.settings import TILE
from deepcells.weapons import SKILLS, WEAPONS
from world_sites import sites
from world_rules import export_rules
from journey_rules import encounter_samples, stock_samples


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
                elite=enemy.elite, level=enemy.lvl, w=enemy.w, h=enemy.h)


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
                            left=arena["x0"], right=arena["x1"], wave=wave, reward=arena["reward"],
                            name=_chest(0, 0, arena["reward"])["name"]))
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
    if room.vortex_gallery:
        gallery = room.vortex_gallery
        data["gallery"] = dict(lo=gallery["lo"], hi=gallery["hi"], floor=gallery["floor"],
                               landings=[(col, land[-1]) for col, land in gallery["landings"]])
        if room.vortex_annex:
            cols = room.vortex_annex["cols"]
            data["gallery"]["annex"] = (min(cols) + max(cols) + 1) * TILE // 2
    if room.mystery_vault:
        data["mystery"]["spawn"] = room.mystery_vault["spawn"]
    for left, right, _, _, theme in room.theme_boxes:
        if theme == "exterior":
            # theme_at uses a half-open interval of tile columns.
            data["exterior"] = (left, right)
    # Fresh expeditions have no prior NPC choices or saved placement history.
    g = SimpleNamespace(room=room, seed=seed, level_no=n, in_hub=False, in_sanct=False,
                        meta={}, expedition_state={vortex_routes.LAYOUT_KEY: True}, enemies=[],
                        benches=[(o["x"], o["y"]) for o in objects if o["kind"] == "bench"])
    expedition_features.prepare(g)
    exceptional_enemies.prepare(g)
    key = g.expedition_state["n3_layout"][str(n)]
    if key is not None:
        for actor in enemies:
            if actor["key"] == key:
                actor["variant"] = exceptional_enemies.SPAWN_KIND[room.spawns[key][3]["cls"]]
    data["features"], data["storySpots"], data["events"] = [], [], []
    for o in g.expedition_objects:
        if o["effect"] != "event" or o["kind"] in rare_landmarks.SITES or o["kind"] == vortex_attunements.KIND:
            data["features"].append(o)
        else:
            data["events"].append(o)
            data["storySpots"].append([o["x"], o["y"]])
    return data


def export_worlds(g, out, audit_dir):
    """Only rules ship. Full maps stay in the local differential test corpus."""
    assert TILE == 32
    folder = out / "world"
    folder.mkdir(exist_ok=True, parents=True)
    state = random.getstate()
    try:
        rules = export_rules()
        (folder / "rules.json").write_text(json.dumps(rules, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        (audit_dir / "encounters.json").write_text(json.dumps(encounter_samples()), encoding="utf-8")
        (audit_dir / "market.json").write_text(json.dumps(stock_samples()), encoding="utf-8")
        references = audit_dir / "world"
        references.mkdir(exist_ok=True, parents=True)
        seeds = (*SEEDS, 0, 42, 1000000, 4294967295, 4, 10, 17, 40)
        for seed in seeds:
            for n in range(len(levels.LEVELS)):
                random.seed(seed)
                data = _region(seed, n)
                if "gallery" in data:
                    data["gallery"]["name"] = rules["charts"][n]["gallery"]
                for feature in data["features"]:
                    if feature["kind"] in rare_landmarks.SITES:
                        feature["ruin"] = next(s for s in rules["ruins"] if s["kind"] == feature["kind"])
                    if feature["kind"] == vortex_attunements.KIND:
                        feature["choices"] = rules["disciplines"][n]
                path = references / f"{seed}-{n}.json"
                path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    finally:
        random.setstate(state)
    print("Native world layouts", len(seeds) * len(levels.LEVELS))
