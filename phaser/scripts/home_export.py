"""Export the guild, the narrative tables and the source prologue without opening a save."""
import json
import random
import shutil
import subprocess
from dataclasses import asdict

import pygame
from deepcells import bonds, fracture, longquest, memories, narrative, progression, sanctuary
from deepcells import exploration, vortex_guild, sprites as art, settings
import story_film as cinema


def prologue(root, folder):
    # Captions and chapter navigation remain live HTML, not burned into the film.
    surface = pygame.Surface((settings.W, settings.H)).convert()
    width, height, fps = settings.W, cinema.FILM_H, cinema.FPS
    frame = surface.subsurface((0, 0, width, height))
    target = folder / 'prologue.webm'
    audio = root / 'assets' / 'audio'
    duration = sum(chapter[3] for chapter in cinema.CHAPTERS)
    cues = [('explode.ogg', 11250, .42), ('pickup.ogg', 23600, .20),
            ('door.ogg', 39300, .19), ('portal.ogg', 51400, .27)]
    effects = [item for name, _, _ in cues for item in ('-i', str(audio/name))]
    delay = [f'[{i+2}:a]volume={gain},adelay={offset}:all=1[s{i}]'
             for i, (_, offset, gain) in enumerate(cues)]
    stems = ''.join(f'[s{i}]' for i in range(len(cues)))
    mix = ';'.join([
        f'[1:a]volume=.53,afade=t=in:st=0:d=1.6[base]',
        *delay,
        f'[base]{stems}amix=inputs={len(cues)+1}:duration=first:normalize=0,'
        f'alimiter=limit=.8:level=0,afade=t=out:st={duration-2}:d=2[audio]',
    ])
    with subprocess.Popen([
        'ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
        '-s', f'{width}x{height}', '-r', str(fps), '-i', '-',
        '-stream_loop', '-1', '-i', str(audio/'story_ambient.ogg'), *effects,
        '-filter_complex', mix, '-map', '0:v', '-map', '[audio]', '-t', str(duration),
        '-c:v', 'libvpx-vp9', '-row-mt', '1', '-threads', '2', '-deadline', 'realtime',
        '-cpu-used', '6', '-g', '48', '-b:v', '0', '-crf', '32', '-pix_fmt', 'yuv420p',
        '-c:a', 'libopus', '-b:a', '64k', str(target)
    ], stdin=subprocess.PIPE) as encoder:
        for i, (_, _, _, length, _, _) in enumerate(cinema.CHAPTERS):
            for tick in range(int(length * fps)):
                cinema.render(surface, i, tick / fps)
                if tick in (fps * 2, (length // 2 + 2) * fps):
                    part = int(tick >= fps*length/2)
                    pygame.image.save(frame, folder / f'chapter-{i}-{part}.png')
                    if not part:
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
                    chapters=cinema.CHAPTERS, decisions=narrative.MISSIONS, endings=narrative.ENDINGS,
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
            prologue(root, folder)
        print('Guild:', len(actors), 'residents,', len(data['bays']), 'rooms,', len(data['chapters']), 'chapters')
    finally:
        random.setstate(state)
