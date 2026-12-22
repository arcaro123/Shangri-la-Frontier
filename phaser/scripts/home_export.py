"""Export the guild, the narrative tables and the source prologue without opening a save."""
import json
import random
import shutil
import subprocess
from dataclasses import asdict

import pygame
from deepcells import bonds, fracture, longquest, memories, narrative, progression, sanctuary, story
from deepcells import exploration, vortex_guild, sprites as art, settings


def prologue(folder):
    # Use the actual authored scene renderer. Captions are live HTML so they
    # remain legible on a scaled canvas and can be stepped through by hand.
    surface = pygame.Surface((settings.W, settings.H)).convert()
    width, height, fps = settings.W, settings.H - 144, 20
    frame = surface.subsurface((0, 0, width, height))
    target = folder / 'prologue.webm'
    with subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                           '-s', f'{width}x{height}', '-r', str(fps), '-i', '-', '-an',
                           '-c:v', 'libvpx-vp9', '-row-mt', '1', '-threads', '2', '-deadline', 'realtime',
                           '-cpu-used', '6', '-g', '40', '-b:v', '0', '-crf', '26', '-pix_fmt', 'yuv420p',
                           str(target)], stdin=subprocess.PIPE) as encoder:
        for i, (_, _, theme, duration, _, color) in enumerate(story.SCENES):
            for tick in range(int(duration * fps)):
                story.scene(surface, i, tick / fps, duration, theme, color)
                if tick == fps * 3:
                    pygame.image.save(frame, folder / f'chapter-{i}.png')
                encoder.stdin.write(pygame.image.tobytes(frame, 'RGB'))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('Prologue encoding failed')


def export_home(g, root, out, film=True):
    folder = out / 'home'
    folder.mkdir(exist_ok=True, parents=True)
    state = random.getstate()
    try:
        g.meta.update(restoration=0, npc_memory={}, fragments=0)
        g.in_sanct = False
        g.load_hub()
        actors = {}
        for key, lines in bonds.STORIES.items():
            name, color, advice = fracture.NPC[key]
            actors[key] = dict(name=name, color=color, advice=advice, story=lines,
                               voice=memories.VOICES[key], position=sanctuary.SLOTS[key])
            for suffix in ('', '_portrait'):
                name = key + suffix + '.png'
                shutil.copyfile(root / 'assets/sanctuary' / name, folder / name)
        data = dict(bays=sanctuary.BAYS, titles=sanctuary.ROOM_NAMES, people=actors,
                    chapters=story.SCENES, decisions=narrative.MISSIONS, endings=narrative.ENDINGS,
                    quests=longquest.QUESTS, trials=longquest.TRIALS, links=exploration.LINKS,
                    descriptions=progression.DESC, paths=vortex_guild.CLASS_PATHS, projects=vortex_guild.PROJECTS,
                    books={k: [asdict(n) for n in progression.nodes(k)] for k in ['paths', *progression.PATTERNS]},
                    start=g.room.start, grid=[''.join(row) for row in g.room.grid],
                    fixtures=[(o['kind'], o['x'], o['y']) for o in g.hub_objs])
        (folder / 'home.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        real = g.screen
        g.screen = g.world
        art.set_light_target(g.world)
        g.npcs = []
        g.player.draw = lambda *a, **kw: None
        g.mode = 'play'
        g.enemies = []
        g.player.x = -400
        g.room_title_t = 0
        # Each slice spans one native room. Keep animated residents separate.
        for stage in range(4):
            g.meta['restoration'] = stage
            for kind, col, floor, key in sanctuary.BAYS:
                x = col * 32 + 16 - 320
                y = 784
                g.draw_world((x, y))
                panel = g.screen.subsurface((80, 0, 480, 360))
                pygame.image.save(panel, folder / f'{kind}-{stage}.png')
        g.screen = real
        if film:
            prologue(folder)
        print('Guild:', len(actors), 'residents,', len(data['bays']), 'rooms,', len(data['chapters']), 'chapters')
    finally:
        random.setstate(state)
