"""Measure campaign combat factors independently of map and loot generation."""
import json
import random
from types import SimpleNamespace

from deepcells import approved_enemy_roster as roster
from deepcells import ascension, bosses, entities, longquest, minibosses, vortex_fractures
from deepcells.levels import LEVELS
from deepcells.rooms import Room
from deepcells.settings import TILE


def _roster(level):
    x, y = 13.5 * TILE, 9 * TILE
    # levels.place_enemies uses the level index. Mini-boss spawns in the
    # generated maze instead supply cfg["tier"]. Final bosses have no lvl.
    for index, kind in enumerate(sorted(roster.NORMAL)):
        cls = getattr(entities, kind)
        for elite in (False, True):
            size = ("petit", "mitja", "gran")[(index + level + int(elite)) % 3]
            yield cls(x, y, None, size=size, elite=elite, lvl=level)
    for size in ("petit", "mitja"):
        yield entities.Slime(x, y, None, size=size, split=True, lvl=level)
    for kind in sorted(roster.BOSSES):
        if kind in ("DragonBoss", "KingBoss"):
            yield getattr(bosses, kind)(x, y, None)
        else:
            yield getattr(minibosses, kind)(x, y, None, lvl=LEVELS[level]["tier"])


def _sample(room, level, returning, trial, fracture):
    # Positive Fracture ranks disable legacy trials at expedition start.
    state = {vortex_fractures.KEY: fracture}
    g = SimpleNamespace(level_no=level, expedition_state=state, room=room, trial=trial,
                        in_hub=False, in_sanct=False, player=SimpleNamespace(max_flasks=2))
    if returning:
        ascension.state(g)["phase"] = "return"
    assert ascension.second(g) == returning
    flasks = vortex_fractures.refill(g, g.player)
    for e in _roster(level):
        ascension.scale_enemy(e, g)
        vortex_fractures.scale(e, g)
        longquest.scale_enemy(e, g.trial)
        # One native tick under stun exercises the real cooldown timer, without
        # letting AI decisions reset it. Reapplying ascension must be harmless.
        e.stun = e.cool = 1.
        entities.Enemy.update(e, 1 / 60, g)
        assert e.hp == e.max_hp > 0 and 0 < e.cool < 1 and not e.dead
        yield dict(kind=type(e).__name__, size=e.size, elite=e.elite, boss=e.boss,
                   split=getattr(e, "split", False), level=level, returning=returning,
                   trial=trial, fracture=fracture, hp=e.hp, dmg=e.dmg,
                   contact=e.contact, cool=e.cool, flasks=flasks)


def export_difficulty(audit_dir):
    room = Room(0, "Combat", 20, 12)
    for row in room.grid[:9]:
        row[:] = ["."] * room.w
    rng = random.getstate()
    try:
        random.seed(31749)
        profiles = [(t, 0) for t in range(len(longquest.TRIALS))]
        profiles += [(0, f) for f in range(1, vortex_fractures.MAX + 1)]
        rows = [row for level in range(len(LEVELS)) for returning in (False, True)
                for trial, fracture in profiles
                for row in _sample(room, level, returning, trial, fracture)]
    finally:
        random.setstate(rng)
    (audit_dir / "difficulty-traces.json").write_text(json.dumps(rows, separators=(",", ":")))
    return dict(tiers=[x["tier"] for x in LEVELS], names=list(longquest.BIOMES),
                trialHealth=[t[1] for t in longquest.TRIALS],
                trialNames=[t[0] for t in longquest.TRIALS],
                fractureNames=list(vortex_fractures.TITLES))
