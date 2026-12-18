"""Pack the native world objects and puzzle masonry into a single Phaser atlas."""
import json
from types import SimpleNamespace

import pygame

from deepcells import exploration, maze, sprites
from deepcells.rooms import Room
from deepcells.settings import TILE


def _surface(w, h):
    return pygame.Surface((w, h), pygame.SRCALPHA)


def _mystery_frames(level, theme):
    """Call the installed drawers with a separate, in-memory discovery state."""
    room = Room(level, "", 4, 4)
    room.set_theme_boxes([(0, 4, 0, 4, theme)])
    room.secrets = [dict(mouth=(0, 3), found=False)]
    game = SimpleNamespace(level_no=level, seed=31749, room=room, in_hub=False, in_sanct=False,
                           expedition_state={}, player=SimpleNamespace(cx=-500))
    game.screen = _surface(TILE, 3 * TILE)
    room.draw_lifts(game.screen, (0, 0))
    exploration.draw(game, (0, 0))
    yield f"wall-{level}", game.screen
    room.secrets[0]["found"] = True
    for done in (False, True):
        exploration.state(game)["done"] = done
        for key in ("clue", "stone0", "stone1", "stone2", "return", "vault"):
            if not done and key in ("return", "vault"):
                continue
            stone = key.startswith("stone")
            obj = dict(kind="stone" if stone else key, number=int(key[-1]) if stone else -1, x=24, y=64)
            room._mystery_placements = [obj]
            game.screen = _surface(48, 64)
            exploration.draw(game, (0, 0))
            yield f"{key}-{level}-{int(done)}", game.screen


def _frames(g):
    yield "glow", sprites.load("glow.png", alpha=False)
    yield "heart", sprites.strip("items.png", 32)[3]
    for i, frame in enumerate(sprites.strip("campfire.png", 52)):
        yield f"bench-{i}", frame
    for material in ("wood", "iron", "gold"):
        for i, frame in enumerate(sprites.strip(f"chest_{material}.png", 70)):
            yield f"{material}-{i}", frame
    for level, theme in enumerate(maze.THEMES):
        yield from _mystery_frames(level, theme)
    for theme in (*maze.THEMES, "exterior"):
        for i, frame in enumerate(g.door_frames(g.door_biome(theme))[:2]):
            yield f"door-{theme}-{i}", frame
    # The lift travels independently of the two rails and its cables.
    room = Room(0, "", 4, 4)
    room.add_lift(1, 1, 3)
    surface = _surface(128, 13)
    room.draw_lifts(surface, (-16, TILE))
    yield "cabin", surface


def export_objects(g, out):
    frames = {}
    sheet = _surface(1024, 1024)
    x = y = 1
    row = 0
    for key, image in sorted(_frames(g), key=lambda pair: -pair[1].get_height()):
        w, h = image.get_size()
        assert key not in frames and image.get_bounding_rect().width, key
        if x + w >= sheet.get_width():
            x, y, row = 1, y + row + 2, 0
        assert y + h < sheet.get_height(), key
        frames[key] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False, trimmed=False,
                           spriteSourceSize=dict(x=0, y=0, w=w, h=h), sourceSize=dict(w=w, h=h))
        sheet.blit(image, (x, y))
        x += w + 2
        row = max(row, h)
    folder = out / "world"
    folder.mkdir(exist_ok=True, parents=True)
    pygame.image.save(sheet.subsurface((0, 0, 1024, y + row + 1)), str(folder / "landmarks.png"))
    (folder / "landmarks.json").write_text(json.dumps({"frames": frames}, separators=(",", ":")))
    print("Native world objects:", len(frames), "frames")
