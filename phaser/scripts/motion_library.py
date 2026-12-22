"""Publish original, on-demand motion sheets. Keep the arena preload list small."""
import hashlib
import json
import shutil

import pygame
from deepcells import (animation_timing, approved_enemy_roster as roster, ascension,
                       bestiary, boss_motion, enemy_animation_upgrade, exceptional_enemies,
                       full_enemy_animation as guardians, pixel_enemies as pixel, sprites)


def export_library(out, hashes, arena_art):
    entries = []
    sheets = {}
    counts = dict(base=0, ascension=0, exceptional=0, phases=0)

    def publish(source, target, cells, category, w=128, h=128, columns=None):
        """Check layout before serving. A shared guardian strip is stored only once."""
        width = columns or cells
        assert cells % width == 0
        size = (width * w, cells // width * h)
        assert pygame.image.load(str(source)).get_size() == size, (source, size)
        rel = target + ".png"
        dest = out / rel
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        if rel in hashes:
            assert digest == hashes[rel]
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)
            hashes[rel] = digest
        sheets[target] = dict(width=w, height=h, columns=width, frames=cells)
        counts[category] += 1

    assets = sprites.ASSETS
    for name in sorted({pixel.SPECIES[key] for key in roster.NORMAL}):
        for role, cells in pixel.INDEX[name].items():
            stem = f"{name}_{role}"
            publish(assets / "pixel" / (stem + ".png"),
                    stem if stem in arena_art else "motion/" + stem, cells, "base")
            for i in range(len(ascension.NAMES)):
                variant = f"{i}_{stem}"
                publish(assets / "pixel/ascension" / (variant + ".png"),
                        "motion/" + variant, cells, "ascension")
            if name in exceptional_enemies.SPECS:
                publish(assets / "exceptional" / (stem + ".png"),
                        "motion/rare_" + stem, cells, "exceptional")

    for name, (w, h) in boss_motion.CELL.items():
        for phase in (1, 2, 3):
            for role in boss_motion.ROLES:
                stem = f"{name}_{phase}_{role}"
                publish(assets / "boss_motion" / (stem + ".png"),
                        "motion/" + stem, boss_motion.N, "phases", w, h, 4)

    for key, title, _, family, origin, behaviour, note in bestiary.DATA:
        assert key in roster.APPROVED
        boss = key in roster.BOSSES
        name = {"DragonBoss": "dragon", "KingBoss": "king"}.get(key) or pixel.SPECIES[key]
        entry = dict(id=key, title=title, family=family, origin=origin, behaviour=behaviour,
                     note=note, sheet=name, boss=boss)
        if key in guardians.MATERIAL:
            entry["material"] = guardians.MATERIAL[key]
        if name in boss_motion.CELL:
            entry["size"] = boss_motion.SIZE[name]
        if not boss and name in exceptional_enemies.SPECS:
            title, _, description = exceptional_enemies.SPECS[name]
            entry["rare"] = dict(title=title, description=description)
        entries.append(entry)

    assert len(entries) == len(roster.APPROVED) == 18
    assert {row["id"] for row in entries} == roster.APPROVED
    assert counts == dict(base=54, ascension=216, exceptional=16, phases=72), counts
    manifest = dict(entries=entries, sheets=sheets, counts=counts, ascension=ascension.NAMES,
                    windup=animation_timing.WINDUP, active=enemy_animation_upgrade.ACTIVE)
    (out / "motion.json").write_text(json.dumps(manifest, ensure_ascii=False))
    print("Original motion library:", len(entries), "entries,", counts)
