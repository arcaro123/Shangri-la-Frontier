"""Reproducible, level-zero combat profiles for the ten approved creatures."""
import random

from deepcells import approved_enemy_roster, entities, pixel_enemies
from deepcells.settings import TILE


def export_roster(g, actor, cam):
    """Use native constructors without spawning into the comparison encounter."""
    sizes = ("petit", "mitja", "gran")
    # Use world coordinates. enemy_scale.apply derives a small height offset
    # from the original centre and floor before translating to camera space.
    cx, floor = cam[0] + 13.5 * TILE, g.boss.floor_px
    assert cx > g.player.cx and g.room.ground_px(cx, floor + 1)
    profiles = {}

    def profile(kind, size, elite=False, split=False):
        group = "child" if split else "elite" if elite else "normal"
        key = f"duel-{kind}-{group}-{size}"
        cls = getattr(entities, kind)
        options = {"split": True} if split else {}
        e = cls(cx, floor, key, size=size, elite=elite, lvl=0, **options)
        e.face = -1
        e.on_ground = not e.flying
        if e.flying:
            e.y = floor - 64 - e.h
        e.home = (e.cx, e.cy)
        if split:
            # Slime.on_death assigns this after constructing each child.
            e.cool = 1.2
        assert not any(g.room.rect_has_tile(e.rect, ch) for ch in ("#", "S")), key
        assert e.hp == e.max_hp > 0 and e.dmg > 0 and e.contact > 0, key
        # The four heavy classes keep the "gran" combat category even when
        # a smaller requested size changes the geometry. Preserve both.
        data = actor(e, pixel_enemies.SPECIES[kind], e.h)
        data.update(size=e.size, elite=e.elite, split=getattr(e, "split", False), state=e.state)
        return data

    rng = random.getstate()
    try:
        random.seed(g.seed)
        for kind in sorted(approved_enemy_roster.NORMAL):
            row = {
                "sizes": {size: profile(kind, size) for size in sizes},
                "elites": {size: profile(kind, size, elite=True) for size in sizes},
            }
            if kind == "Slime":
                row["children"] = {size: profile(kind, size, split=True) for size in sizes[:2]}
            profiles[kind] = row
    finally:
        random.setstate(rng)
    return profiles
