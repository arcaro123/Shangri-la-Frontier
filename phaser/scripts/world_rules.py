"""Small, seed-independent inputs to the browser world generator."""
from dataclasses import asdict
from journey_rules import rules as journey_rules

from deepcells import bestiary, biome_dynamic, exploration, levels, longquest, maze
from deepcells import map_geometry, terrain_detail, themes, vortex_galleries
from deepcells import expedition_features, rare_landmarks, vortex_attunements
from deepcells.game import CLS, MINI_TYPES
from deepcells.weapons import SKILLS, WEAPONS


def _boss(tag):
    name = {"boss1": "DragonBoss", "boss2": "KingBoss"}.get(tag)
    if not name:
        name = MINI_TYPES[tag].__name__
    return dict(id=name, name=bestiary.INDEX[name][1])


def _body(tag, size, elite, residue):
    # The approved roster redirects some legacy tags. Record the constructor's
    # actual body, including a flyer's vertical offset, before collision fitting.
    actor = CLS[tag](300, 300 + residue, None, size=size, elite=elite, lvl=0)
    return dict(id=type(actor).__name__, w=actor.w, h=actor.h, size=actor.size, elite=actor.elite,
                dx=actor.cx-300, dy=actor.y+actor.h-300-residue, flying=actor.flying)


def export_rules():
    charts = []
    kinds = set()
    for n, theme in enumerate(maze.THEMES):
        cfg = levels.LEVELS[n]
        title, symbols, rule, answer, clue, story, *_ = exploration.MYSTERIES[n]
        name, warn, active, opened, color, slow, reward = biome_dynamic.RULES[theme]
        pool = levels.POOLS[theme]
        for rows in pool.values():
            kinds.update((tag, size) for tag, size, _ in rows)
        charts.append(dict(
            **asdict(maze.CHARTS[n]), theme=theme, name=longquest.BIOMES[n],
            tier=cfg["tier"], next=levels.NEXT.get(n, []), pool=pool,
            bosses=[_boss(tag) for tag in cfg["bosses"]], arena=maze.ARENAS[n],
            features=expedition_features.BIOMES[n], gallery=vortex_galleries.NAMES[n], galleryWeapons=vortex_galleries.WEAPONS[n],
            mystery=dict(title=title, symbols=symbols, rule=rule, answer=answer, clue=clue, story=story),
            site=dict(name=name, warning=warn, active=active, open=opened,
                      color=color, slow=slow, reward=reward)))
    kinds.update((tag, "mitja") for tag in ("spider", "golem", "slime", "skeleton", "knight"))
    bodies = {f"{tag}/{size}/{int(elite)}": [_body(tag, size, elite, j) for j in range(5)]
              for tag, size in sorted(kinds) for elite in (False, True)}
    decor = {key: themes.DECOR[key] for key in maze.THEMES}
    props = {k for table in decor.values() for k, _, _ in table}
    flora = {key: {prop: terrain_detail.prop(key, prop).get_size()
                   for prop in row if prop} for key, row in terrain_detail.FLORA.items()}
    ruins = [dict(kind=kind, name=name, biomes=biomes, color=color, description=desc,
                  lore=lore, label=label, cost=cost)
             for kind, (name, biomes, color, desc, lore, label, cost) in rare_landmarks.SITES.items()]
    return dict(campaign=journey_rules(), charts=charts, bodies=bodies, weights=levels.CAT_WEIGHTS, ruins=ruins,
                disciplines=[[dict(id=k, name=vortex_attunements.NAMES[k], text=vortex_attunements.DETAILS[k])
                              for k in pair] for pair in vortex_attunements.PAIRS],
                weapons=levels.WEAPON_POOL, skills=levels.SKILL_POOL,
                names={k: v["name"] for menu in (WEAPONS, SKILLS) for k, v in menu.items()},
                decor=decor, dimensions={k: map_geometry.decor_size(k) for k in sorted(props)},
                flora=terrain_detail.FLORA, floraSizes=flora)
