"""Pack the native biome layers, props and every reachable 32 px terrain frame.

Each biome is reusable across seeds. The browser only requests assets for the
current room. The diagnostic camera and the Python game state are left intact.
"""
import json
from itertools import product

import pygame

from deepcells import biome_depth as depth, maze, sprites as art, terrain_detail as terrain
from deepcells import encounter_context, expedition_features, rare_landmarks, vortex_galleries
from deepcells.themes import DECOR, THEMES


def _tiles(game, theme):
    # terrain_detail.vertex uses nested 2x2 and 4x4 squares. A corner of
    # depth 2 cannot share a tile with a corner of depth 0. An exposed edge
    # always joins two corners of depth 0.
    for corners in product(range(3), repeat=4):
        if max(corners) - min(corners) > 1:
            continue
        a, b, c, d = corners
        code = ''.join(map(str, corners))
        for mask in range(16):
            if mask & 1 and a + b or mask & 2 and a + c or mask & 4 and b + d or mask & 8 and c + d:
                continue
            for v in range(4):
                t = terrain.rock_frame(theme, corners, v, bool(mask & 1)).copy()
                if mask and theme in depth.THEME_KEYS:
                    t.blit(depth.trim(theme, mask, v), (0, 0))
                yield f'rock-{code}-{mask}-{v}', t
    # Compose back tiles and ambient occlusion in the same order as bake_chunk.
    ao = game.ao_surfs()
    tiles = art.tileset(theme)
    for mask, v, kind in product(range(16), range(4), '.=S'):
        t = pygame.Surface((32, 32), pygame.SRCALPHA)
        if theme != 'exterior':
            t.blit(game.back_tiles(theme)[v], (0, 0))
        if kind == '=':
            t.blit(depth.platform(theme, v) if theme in depth.THEME_KEYS else tiles[12], (0, 0))
        elif kind == 'S':
            t.blit(tiles[13], (0, 0))
        for i, (side, pos) in enumerate((('t', (0, 0)), ('l', (0, 0)), ('r', (24, 0)), ('b', (0, 22)))):
            if mask & 1 << i:
                t.blit(ao[side], pos)
        yield f'air-{kind}-{mask}-{v}', t


def _props(theme):
    names = {row[0] for row in DECOR[theme]}
    names.update(n for n in terrain.FLORA[theme] if n)
    if theme == 'exterior':
        # The end of the last biome inherits props from the throne room.
        names.update(row[0] for row in DECOR['tron'])
    for name in sorted(names):
        yield 'prop-' + name, terrain.prop(theme, name)
    if theme in maze.THEMES:
        index = maze.THEMES.index(theme)
        for kind, _, prop, _, _ in expedition_features.BIOMES[index]:
            yield 'feature-' + kind, terrain.prop(theme, prop)
        for kind, (_, biomes, *_) in rare_landmarks.SITES.items():
            if index in biomes:
                for restored in (0, 1):
                    yield f'feature-{kind}-{restored}', rare_landmarks.architecture(kind, restored)
        for kind in encounter_context.DETAILS:
            yield 'vignette-' + kind, encounter_context.vignette(index, kind)
            for done in (0, 1):
                yield f'event-{kind}-{done}', encounter_context.stage(index, kind, bool(done))
        yield 'gallery', vortex_galleries.centerpiece(theme)
        for i in (0, 1):
            yield f'gallery-arch-{i}', vortex_galleries.architecture(theme, 192, i)
            yield f'gallery-relic-{i}', vortex_galleries.gallery_relic(theme, i)
    for i, flame in enumerate(art.strip('torch.png', 20)):
        yield 'flame-' + str(i), flame
    if theme != 'exterior':
        for n in range(3):
            yield f'relic-{n}', art.load(f'biomes/{theme}_relic{n}.png')
    yield 'glow', art.load('glow.png', alpha=False)
    accent = tuple(int(c * .10) for c in THEMES[theme]['accent'])
    yield 'fog', art.fit(art.tinted_rgb('fog.png', accent), 427, 120)
    # Native platform pillars and overhead iron chains, repeated in tile units.
    base = tuple(int(c * .48) for c in THEMES[theme]['wall'])
    edge = tuple(int(c * .65) for c in THEMES[theme]['hi'])
    post = pygame.Surface((32, 32), pygame.SRCALPHA)
    pygame.draw.rect(post, base, (11, 0, 10, 32))
    pygame.draw.line(post, edge, (11, 0), (11, 31), 2)
    pygame.draw.line(post, base, (4, 24), (28, 24), 3)
    yield 'post', post
    chain = pygame.Surface((10, 32), pygame.SRCALPHA)
    pygame.draw.line(chain, (32, 28, 36), (5, 0), (5, 31), 3)
    for y in range(0, 32, 7):
        pygame.draw.line(chain, (100, 82, 64), (4, y), (5, y + 3))
    yield 'iron', chain


def _atlas(game, theme, folder):
    images = [*_props(theme), *_tiles(game, theme)]
    images.sort(key=lambda pair: -pair[1].get_height())
    frames = {}
    canvas = pygame.Surface((1280, 2048), pygame.SRCALPHA)
    x = y = row = 0
    for name, image in images:
        w, h = image.get_size()
        if x + w > canvas.get_width():
            y += row + 2
            x = row = 0
        assert y + h <= canvas.get_height(), (theme, name)
        canvas.blit(image, (x, y))
        frames[name] = dict(frame=dict(x=x, y=y, w=w, h=h))
        row = max(row, h)
        x += w + 2
    path = folder / ('land-' + theme)
    pygame.image.save(canvas.subsurface((0, 0, canvas.get_width(), y + row)), str(path.with_suffix('.png')))
    path.with_suffix('.json').write_text(json.dumps(dict(frames=frames), separators=(',', ':')))


def export_landscapes(g, out):
    folder = out / 'world'
    folder.mkdir(exist_ok=True, parents=True)
    for theme in (*maze.THEMES, 'exterior'):
        _atlas(g, theme, folder)
        if theme == 'exterior':
            sky = art.fit(art.load('scenery_exterior_0.png', alpha=False), 1280, 408)
            pygame.image.save(sky, str(folder / 'land-exterior-far.png'))
        else:
            for layer in ('far', 'mid', 'near'):
                surface = art.load(f'biome_depth/{theme}_{layer}.png', alpha=layer != 'far')
                w, h = surface.get_size()
                assert 640 <= w < 2048 and 360 <= h < 2048
                pygame.image.save(surface, str(folder / f'land-{theme}-{layer}.png'))
